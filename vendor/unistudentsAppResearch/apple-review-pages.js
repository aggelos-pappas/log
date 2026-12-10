import { setTimeout as sleep } from 'node:timers/promises';

const storefronts = {
  us: '143441-1', gb: '143444-2', ca: '143455-6', au: '143460-27',
  de: '143443-4', fr: '143442-3', es: '143454-8', it: '143450-7',
  nl: '143452-10', se: '143456-17', gr: '143448-1', fi: '143447', pl: '143478'
};

export async function collectAppleReviewPages({
  scraper, id, appId, countries, maxReviews = 2500, maxPages = 10, since,
  delay = sleep, fetchPage = fetch, featured
}) {
  const rows = new Map();
  const coverage = [];
  const cutoff = since ? Date.parse(since) : -Infinity;
  let requested = false;
  async function request(call) {
    if (requested) await delay(1250);
    requested = true;
    return call();
  }

  const trackId = id ?? (await request(() => scraper.app({
    appId, country: countries[0], requestOptions: { timeout: 8000 }
  }))).id;
  if (!/^\d+$/.test(String(trackId))) throw new TypeError('Expected an Apple track ID');

  for (const country of new Set(countries)) {
    if (rows.size >= maxReviews) break;
    const result = { country, rssPages: 0, deepPages: 0, count: 0, beforeCutoffCount: 0, stopReason: 'rss_page_limit' };
    coverage.push(result);
    const localIds = new Set();
    const rssLimit = Math.min(maxPages, 10);
    let lastPageSize = 0;
    let rssEnded = false;
    let lowercase = false;
    const rssBatches = new Set();

    function add(batch, source) {
      let crossedCutoff = false;
      for (const review of batch) {
        if (review.id == null) throw new TypeError('Apple review is missing its ID');
        const key = String(review.id);
        const date = Date.parse(review.updated ?? review.date);
        if (date < cutoff) crossedCutoff = true;
        if (localIds.has(key)) continue;
        localIds.add(key);
        if (date < cutoff) result.beforeCutoffCount++;
        if (since && (!(date >= cutoff) || typeof review.text !== 'string' || !review.text.trim())) continue;
        if (rows.has(key) || rows.size >= maxReviews) continue;
        rows.set(key, { ...review, id: key, country, source });
        result.count++;
      }
      if (rows.size >= maxReviews) result.stopReason = 'review_limit';
      else if (crossedCutoff && source !== 'apple-listing-featured') result.stopReason = 'date_cutoff';
    }

    try {
      for (let page = 1; page <= rssLimit; page++) {
        const readRss = () => request(() => scraper.reviews({
          id: trackId, country, page, sort: scraper.sort.RECENT,
          requestOptions: {
            timeout: 8000,
            ...(lowercase ? {
              url: `https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${trackId}/sortby=mostrecent/json`
            } : {})
          }
        }));
        let batch;
        let lastError;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            batch = await readRss();
            if (!Array.isArray(batch)) throw new TypeError('Unexpected Apple RSS response');
            lastError = undefined;
            if (batch.some(review => review.id != null && !localIds.has(String(review.id)))) break;
          } catch (error) {
            if ([401, 403, 429].includes(httpStatus(error))) throw error;
            lastError = error;
          }
          if (attempt === 0) lowercase = !lowercase;
        }
        if (lastError) throw lastError;
        result.rssPages++;
        const signature = JSON.stringify(batch.map(review => String(review.id)).sort());
        if (!batch.length || rssBatches.has(signature)) {
          rssEnded = true;
          result.stopReason = batch.length ? 'repeated_page' : 'source_exhausted';
          break;
        }
        rssBatches.add(signature);
        lastPageSize = batch.length;
        add(batch, 'apple-review-feed');
        if (result.stopReason !== 'rss_page_limit') break;
      }
    } catch (error) {
      if (httpStatus(error) === 400) {
        rssEnded = true;
        result.stopReason = 'source_exhausted';
      }
      else {
        result.stopReason = 'request_failed';
        result.error = describeError(error);
        result.httpStatus = httpStatus(error);
      }
    }

    const reachedRssCeiling = result.stopReason === 'rss_page_limit' && rssLimit === 10 &&
      lastPageSize >= 50 && localIds.size >= 500;
    const reachedLastRssPage = result.stopReason === 'rss_page_limit' && rssLimit === 10;
    // Restart at zero when RSS ended without exposing 500 distinct reviews.
    if (rssEnded || reachedLastRssPage) {
      const startOffset = reachedRssCeiling ? 500 : 0;
      result.rssStopReason = result.stopReason;
      result.deepStartOffset = startOffset;
      try {
        const overlap = startOffset === 0 ? localIds.size : 0;
        const deepBudget = Math.ceil((maxReviews - rows.size + overlap) / 100) + 1;
        const deepBatches = new Set();
        result.stopReason = 'deep_page_limit';
        for (let index = 0; index < deepBudget; index++) {
          const batch = await request(() => readDeepPage(fetchPage, trackId, country, startOffset + index * 100));
          result.deepPages++;
          if (!batch.length) {
            result.stopReason = 'source_exhausted';
            break;
          }
          const signature = JSON.stringify(batch.map(review => review.id));
          if (deepBatches.has(signature)) {
            result.stopReason = 'repeated_page';
            break;
          }
          deepBatches.add(signature);
          add(batch, 'apple-user-reviews-row');
          if (result.stopReason !== 'deep_page_limit') break;
        }
      } catch (error) {
        result.stopReason = httpStatus(error) === 400 ? 'source_exhausted' : 'deep_request_failed';
        if (result.stopReason === 'deep_request_failed') {
          result.error = describeError(error);
          result.httpStatus = httpStatus(error);
        }
      }
    }

    if (!result.count && featured && ![401, 403, 429].includes(result.httpStatus) &&
        !['review_limit', 'date_cutoff'].includes(result.stopReason)) {
      try {
        const batch = await request(() => featured(trackId, country));
        const written = batch.filter(review => typeof review.text === 'string' && review.text.trim());
        const dates = written.map(review => Date.parse(review.updated ?? review.date)).filter(Number.isFinite);
        result.featuredAvailability = {
          writtenCount: written.length,
          beforeCutoffCount: dates.filter(date => date < cutoff).length,
          newestDate: dates.length ? new Date(Math.max(...dates)).toISOString() : null
        };
        add(batch, 'apple-listing-featured');
        if (result.count || !result.error) {
          if (result.error) {
            result.fallbackReason = result.error;
            delete result.error;
          }
          if (result.stopReason !== 'review_limit') result.stopReason = 'featured_only';
        }
      } catch (error) {
        result.stopReason = 'request_failed';
        if (result.error) result.fallbackReason = result.error;
        result.error = describeError(error);
        result.httpStatus = httpStatus(error);
      }
    }
    if ([401, 403, 429].includes(result.httpStatus)) break;
  }
  return { rows: [...rows.values()], coverage };
}

async function readDeepPage(fetchPage, id, country, start) {
  const storefront = storefronts[country];
  if (!storefront) throw new Error(`No deep endpoint storefront header for ${country}`);
  const url = new URL('https://itunes.apple.com/WebObjects/MZStore.woa/wa/userReviewsRow');
  url.search = new URLSearchParams({
    cc: country, id, 'displayable-kind': 11, startIndex: start,
    endIndex: start + 100, sort: 4, appVersion: 'all'
  });
  const response = await fetchPage(url, {
    headers: {
      'X-Apple-Store-Front': `${storefront},29`,
      'User-Agent': 'iTunes/12.12.9 (Macintosh; OS X 13.5)'
    },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Object.assign(new Error(`Apple deep endpoint HTTP ${response.status}`), { status: response.status });
  const { userReviewList } = await response.json();
  if (!Array.isArray(userReviewList)) throw new TypeError('Apple deep endpoint did not return userReviewList');
  return userReviewList.map(row => ({
    id: row.userReviewId ?? row.id, userName: row.name ?? row.userName ?? null,
    userUrl: row.userUrl ?? null, version: row.version ?? null,
    score: Number(row.rating ?? row.score), title: row.title ?? null, text: row.body ?? row.text ?? null,
    url: row.url ?? `https://apps.apple.com/${country}/app/id${id}`,
    updated: row.date ?? row.updated ?? null
  }));
}

function httpStatus(error) {
  return error.status ?? error.statusCode ?? error.response?.statusCode;
}

function describeError(error) {
  if (error.cause?.code) return `${error.message}: ${error.cause.code}`;
  return error.message ?? `HTTP ${httpStatus(error) ?? 'unknown'}`;
}
