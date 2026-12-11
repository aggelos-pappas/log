import { collectReviewWindow } from './review-window.js';
import { collectAppleReviewPages } from './apple-review-pages.js';

const job = JSON.parse(process.argv[2]);
const { store, operation, country, language, query, appId, since, maxPages } = job;
const limit = job.limit ?? Infinity;
const apple = store === 'appStore' || store === 'app-store';
const requestOptions = apple ? { timeout: 12000 } : { timeout: { request: 12000 }, retry: { limit: 0 } };
const locale = apple ? `${language}-${country}` : language;
const listingUrl = (id, storefront = country) => apple
  ? `https://apps.apple.com/${storefront}/app/id${id}`
  : `https://play.google.com/store/apps/details?id=${encodeURIComponent(id)}&hl=${language}&gl=${country}`;

try {
  const { default: scraper } = apple ? await import('app-store-scraper') : await import('google-play-scraper');
  const localized = { country, lang: locale, requestOptions };
  const id = apple && /^\d+$/.test(String(appId)) ? { id: appId } : { appId };
  let data;
  let source;
  let coverage;
  if (operation === 'search') {
    const results = await scraper.search({ ...localized, term: query, num: limit, ...(apple ? { idsOnly: true } : {}) });
    const rows = requireArray(results).slice(0, limit);
    coverage = { stopReason: rows.length >= limit ? 'result_limit' : 'query_returned' };
    if (apple && rows.length) {
      try {
        const { default: common } = await import('app-store-scraper/lib/common.js');
        const details = await common.lookup(rows, 'id', country, locale, requestOptions);
        const byId = new Map(requireArray(details).map(row => [String(row.id), row]));
        data = rows.map((id, index) => ({ ...listing(byId.get(String(id)) ?? { id }), position: index + 1 }));
        if (data.some(row => !row.title || !row.developer)) coverage = { ...coverage, stopReason: 'listing_details_partial', error: 'Some search IDs did not return listing details' };
      } catch (error) {
        data = rows.map((id, index) => ({ ...listing({ id }), position: index + 1 }));
        const code = httpStatus(error);
        coverage = { ...coverage, stopReason: refusalStatus(code) ?? 'listing_lookup_failed', httpStatus: code, error: 'Store listing lookup failed' };
      }
    } else {
      data = rows.map((row, index) => ({ ...listing(row), position: index + 1 }));
    }
  } else if (operation === 'listing') {
    const app = await scraper.app({ ...localized, ...id });
    const ratingDetails = apple ? await appleRatings(scraper, app.id) : null;
    data = listing(app);
    if (ratingDetails) {
      data.ratingDetails = ratingDetails;
      if (ratingDetails.status === 'ok') {
        data.ratings = ratingDetails.count;
        data.ratingHistogram = ratingDetails.histogram;
      }
    }
  } else if (operation === 'reviews') {
    let rows;
    if (apple) {
      const result = await collectAppleReviewPages({
        scraper, ...id,
        countries: job.countries ?? [country], maxReviews: job.limit ?? 2500, maxPages,
        since, featured: (id, storefront) => appleListingReviews(listingUrl(id, storefront))
      });
      rows = result.rows;
      const sources = new Set(rows.map(review => review.source));
      source = sources.size > 1 ? 'apple-multiple-sources' : [...sources][0] ??
        (result.coverage.some(item => item.stopReason === 'featured_only') ? 'apple-listing-featured' : 'apple-review-feed');
      const errors = result.coverage.filter(item => item.error);
      coverage = {
        storefrontCoverage: result.coverage,
        featuredAvailability: result.coverage.length === 1 ? result.coverage[0].featuredAvailability : undefined,
        fallbackReason: result.coverage.length === 1 ? result.coverage[0].fallbackReason : undefined,
        pages: result.coverage.reduce((sum, item) => sum + item.rssPages + item.deepPages, 0),
        stopReason: result.coverage.length === 1 ? result.coverage[0].stopReason : 'see_storefront_coverage',
        httpStatus: errors.find(item => refusalStatus(item.httpStatus))?.httpStatus,
        error: errors.length ? errors.map(item => item.country + ': ' + item.error).join(' | ') : undefined
      };
    } else {
      ({ rows, source, ...coverage } = await collectDatedReviews(scraper, id, localized));
    }
    data = [...new Map(rows.map(review => [review.id, review])).values()].slice(0, limit).map(review => {
      if (!review.id) throw new TypeError('Missing review ID');
      return {
        id: String(review.id), score: review.score ?? null, date: review.updated ?? review.date ?? null,
        version: review.version ?? null, title: review.title ?? null, text: review.text ?? null,
        url: review.url ?? listingUrl(appId),
        ...(apple ? { country: review.country, source: review.source, updated: review.updated ?? review.date ?? null,
          userName: review.userName ?? null, userUrl: review.userUrl ?? null } : {})
      };
    });
  } else throw new Error('Unsupported operation');
  const count = Array.isArray(data) ? data.length : 1;
  const status = refusalStatus(coverage?.httpStatus) ?? (coverage?.error ? 'partial' : count ? 'ok' : 'empty');
  console.log(JSON.stringify({ status, count, source, ...coverage, data }));
} catch (error) {
  const code = httpStatus(error);
  const message = String(error.message ?? (code ? `HTTP ${code}` : error)).slice(0, 500);
  let status = 'request_error';
  if (error.code === 'ERR_MODULE_NOT_FOUND') status = 'dependency_error';
  else if (refusalStatus(code)) status = refusalStatus(code);
  else if (/too many requests/i.test(message)) status = 'rate_limited';
  else if (code === 404 || (operation === 'listing' && /app not found|not available/i.test(message))) status = 'unavailable';
  else if (['ETIMEDOUT', 'ESOCKETTIMEDOUT'].includes(error.code) || /timed? out/i.test(message)) status = 'timeout';
  else if (error instanceof SyntaxError || error instanceof TypeError) status = 'parser_error';
  console.log(JSON.stringify({ status, httpStatus: code, error: message }));
}

async function collectDatedReviews(scraper, id, localized) {
  const result = await collectReviewWindow({
    since, limit, maxPages,
    async readPage(page, cursor) {
      const response = await scraper.reviews({
        ...id, ...localized, sort: scraper.sort.NEWEST, num: 150,
        paginate: true, nextPaginationToken: cursor
      });
      return { rows: requireArray(response?.data), next: response.nextPaginationToken };
    }
  });
  return { ...result, source: 'google-play-newest', httpStatus: httpStatus(result.error),
    error: result.error ? describeError(result.error) : undefined };
}

function httpStatus(error) {
  return error?.statusCode ?? error?.status ?? error?.response?.statusCode ?? error?.response?.status;
}

function refusalStatus(code) {
  if (code === 429) return 'rate_limited';
  if (code === 401 || code === 403) return 'blocked';
}

function describeError(error) {
  return error.message ?? `HTTP ${error.response?.statusCode ?? error.statusCode ?? 'unknown'}`;
}

async function appleRatings(scraper, id) {
  const source = 'app-store-scraper.ratings';
  let fallbackReason;
  try {
    const { ratings, histogram } = await scraper.ratings({ id, country, requestOptions: { timeout: 8000 } });
    // The legacy parser can return zero and an empty histogram for an unrelated page.
    if (Number.isSafeInteger(ratings) && ratings >= 0 && [1, 2, 3, 4, 5].every(star =>
      Number.isSafeInteger(histogram?.[star]) && histogram[star] >= 0)) {
      return { status: 'ok', source, count: ratings, histogram };
    }
    fallbackReason = 'Apple rating endpoint returned no complete star breakdown';
  } catch (error) {
    if (refusalStatus(httpStatus(error))) throw error;
    fallbackReason = describeError(error);
  }

  const fallbackSource = 'apple-listing-ratings';
  try {
    const { shelves } = await appleListingData(listingUrl(id));
    const rating = shelves.productRatings?.items?.[0];
    const counts = rating?.ratingCounts;
    const count = rating?.totalNumberOfRatings;
    if (Number.isSafeInteger(count) && count >= 0 && Array.isArray(counts) &&
        counts.length === 5 && counts.every(value => Number.isSafeInteger(value) && value >= 0) &&
        counts.reduce((sum, value) => sum + value, 0) === count) {
      // Validate the order against Apple's displayed average before assigning star labels.
      const reversed = [...counts].reverse();
      const matchesAverage = values => Math.abs(
        values.reduce((sum, value, index) => sum + value * (index + 1), 0) / count - rating.ratingAverage
      ) <= 0.051;
      const symmetric = counts.every((value, index) => value === reversed[index]);
      const forwardMatches = matchesAverage(counts);
      const reverseMatches = matchesAverage(reversed);
      if (symmetric || forwardMatches !== reverseMatches) {
        const ordered = symmetric || forwardMatches ? counts : reversed;
        const histogram = Object.fromEntries(ordered.map((value, index) => [index + 1, value]));
        return { status: 'ok', source: fallbackSource, count, histogram, fallbackReason };
      }
    }
    return { status: 'unavailable', source: fallbackSource, fallbackReason,
      error: 'Public listing did not provide a verifiable star breakdown' };
  } catch (error) {
    if (refusalStatus(httpStatus(error))) throw error;
    return { status: 'request_failed', source: fallbackSource, fallbackReason, error: describeError(error) };
  }
}

function requireArray(value) {
  if (!Array.isArray(value)) throw new TypeError('Unexpected response: expected an array');
  return value;
}

async function appleListingData(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Object.assign(new Error(`Apple listing HTTP ${response.status}`), { status: response.status });
  const html = await response.text();
  const payload = html.match(/<script\b[^>]*\bid=["']serialized-server-data["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!payload) throw new TypeError('Apple listing data script not found');
  const shelves = JSON.parse(payload)?.data?.[0]?.data?.shelfMapping;
  if (!shelves) throw new TypeError('Apple listing shelves not found');
  return { shelves, url: response.url };
}

async function appleListingReviews(url) {
  const { shelves, url: resolvedUrl } = await appleListingData(url);
  const items = requireArray(shelves.allProductReviews?.items ?? []);
  return items.map(({ review }) => {
    if (!review?.id || typeof review.contents !== 'string') throw new TypeError('Unexpected Apple listing review');
    return {
      id: review.id, score: review.rating, date: review.date,
      title: review.title, text: review.contents, url: resolvedUrl
    };
  });
}

function listing(row) {
  const id = apple ? row?.id : row?.appId;
  if (!id) throw new TypeError('Missing listing ID');
  return {
    appId: String(id), title: row.title ?? null, developer: row.developer ?? null,
    score: row.score ?? null, ratings: (apple ? row.reviews : row.ratings) ?? null,
    summary: operation === 'search' ? (row.summary ?? row.description ?? '').slice(0, 280) || null : row.summary ?? null,
    genreId: row.genreId ?? null,
    primaryGenreId: row.primaryGenreId ?? null,
    ...(operation === 'listing' ? {
      description: row.description ?? null,
      writtenReviewCount: apple ? null : row.reviews ?? null,
      ratingHistogram: apple ? null : row.histogram ?? null,
      version: row.version ?? null,
      updated: row.updated ?? null
    } : {}),
    url: listingUrl(id)
  };
}
