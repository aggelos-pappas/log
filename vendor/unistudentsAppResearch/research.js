import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const worker = fileURLToPath(new URL('./store.js', import.meta.url));
export async function researchApp(config, { onProgress } = {}) {
  const { country, language, appStoreId, googlePlayId, reviewSince } = config;
  const { appleMaxReviews = 2500, googleMaxPages = 100, appleReviewSince = reviewSince } = config;

  if (![country, language].every(value => typeof value === 'string' && /^[a-z]{2}$/.test(value))) {
    throw new Error('Set country and language to two-letter lowercase codes.');
  }
  for (const [field, value] of Object.entries({ reviewSince, appleReviewSince })) {
    const cutoff = new Date(value);
    if (typeof value !== 'string' || !Number.isFinite(+cutoff) ||
        cutoff.toISOString().slice(0, 10) !== value) {
      throw new Error(`Set ${field} to a valid YYYY-MM-DD date.`);
    }
  }
  const bundleId = /^[\w-]+(?:\.[\w-]+)+$/;
  if (!(Number.isSafeInteger(appStoreId) && appStoreId > 0) &&
      !(typeof appStoreId === 'string' && (/^[1-9]\d*$/.test(appStoreId) || bundleId.test(appStoreId)))) {
    throw new Error('Set appStoreId to an Apple track ID or bundle ID.');
  }
  if (typeof googlePlayId !== 'string' || !bundleId.test(googlePlayId)) {
    throw new Error('Set googlePlayId to the Android package ID.');
  }
  if (!Number.isSafeInteger(appleMaxReviews) || appleMaxReviews < 1 ||
      !Number.isSafeInteger(googleMaxPages) || googleMaxPages < 1) {
    throw new Error('appleMaxReviews and googleMaxPages must be positive integers.');
  }

  const startedAt = new Date().toISOString();
  const stores = {};
  for (const [store, appId] of [['app-store', appStoreId], ['google-play', googlePlayId]]) {
    const listing = await collect({ store, appId, operation: 'listing' }, 30_000, onProgress);
    const isApple = store === 'app-store';
    const since = isApple ? appleReviewSince : reviewSince;
    const reviews = ['blocked', 'rate_limited'].includes(listing.status) ? { status: listing.status } : await collect({
      store,
      appId: isApple ? listing.data?.appId ?? appId : appId,
      operation: 'reviews',
      since,
      maxPages: isApple ? 10 : googleMaxPages,
      ...(isApple ? { limit: appleMaxReviews } : {})
    }, isApple ? 30_000 + (27 + Math.ceil(appleMaxReviews / 100)) * 11_000 : 30_000 + googleMaxPages * 13_000, onProgress);

    const { data: rows = [], ...coverage } = reviews;
    const dates = rows.map(row => Date.parse(row.date)).filter(Number.isFinite).sort((a, b) => a - b);
    const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of rows) {
      if (Object.hasOwn(starCounts, row.score)) starCounts[row.score]++;
    }
    stores[store] = {
      listing,
      reviewSample: {
        ...coverage,
        requestedSince: since,
        stopReason: coverage.stopReason ?? coverage.status,
        oldestDate: dates.length ? new Date(dates[0]).toISOString() : null,
        newestDate: dates.length ? new Date(dates.at(-1)).toISOString() : null,
        starCounts,
        reviews: rows
      }
    };
  }

  return { schemaVersion: 1, startedAt, config, stores };

  async function collect(request, timeout, onProgress) {
    let result;
    try {
      const { stdout } = await run(process.execPath, [worker, JSON.stringify({ country, language, ...request })], {
        windowsHide: true, timeout: Math.min(timeout, 2_147_483_647), maxBuffer: 256 * 1024 * 1024
      });
      result = JSON.parse(stdout);
    } catch (error) {
      result = { status: error.killed ? 'timeout' : 'worker_error', error: error.message };
    }
    onProgress?.({ store: request.store, operation: request.operation, status: result.status, count: result.count });
    return { retrievedAt: new Date().toISOString(), ...result };
  }
}
