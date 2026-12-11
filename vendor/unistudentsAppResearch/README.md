# UniStudents app research

Collect ratings and written reviews for one known app in one country across the App Store and Google Play.

Source snapshot from [UniStudents/social-media-playground](https://github.com/UniStudents/social-media-playground/tree/ec926b246e5ebc52eb5249f89087f52bfe8e6c7c/unistudents-app-research).

Requires Node.js 20+. From `vendor/unistudentsAppResearch`:

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run research -- examples/moodle-spain.json
```

On macOS and Linux, use `npm`. Copy the example and set `country`, `language`, `appStoreId` (track or bundle ID), `googlePlayId` (Android package ID), and `reviewSince` (inclusive UTC date in `YYYY-MM-DD` format). Use both IDs for the same product.

The collector pages through written reviews up to the date cutoff and deduplicates them by review ID per store. Google Play defaults to 100 pages with no review-count cap. Apple defaults to 2,500 reviews and uses [`app-store-scraper.reviews()`](https://github.com/facundoolano/app-store-scraper#reviews) to read up to 10 RSS pages. If a page is empty or repeats, it tries the alternate RSS URL before moving to the deeper endpoint. Deep collection starts at offset 500 after 500 distinct RSS reviews, or restarts at zero and deduplicates when RSS ends early. The public listing can supply a limited featured sample. Increase `googleMaxPages` or `appleMaxReviews` if the report shows a configured limit stopped the run.

The last output line gives the JSON report path. For each store, read `listing.data.ratingHistogram` for the aggregate star breakdown when available, and `reviewSample.starCounts` for the breakdown of the written reviews collected. Check `reviewSample.stopReason`, dates, and Apple storefront coverage before drawing conclusions. Ratings and reviews reflect what the selected storefront and language request exposes. Failed operations are recorded alongside any collected results, and the command exits with code 1 for failed or partial operations.

For a sparse Apple sample that reached the date cutoff, optionally set `"appleReviewSince": "2024-11-13"` to look further back on Apple while keeping the Google Play date window. Each store records its effective cutoff. Use the same window for comparisons between stores.

To call the collector from another ES module, import `researchApp` from `research.js` and call `await researchApp(config)`. It returns the report object. The CLI handles progress output and saving the report.

## App research in Log

Log runs the vendor worker through `researchAppReviews` in its [cited research workflow](../../docs/useCases/research/citedBrief.md). The worker preserves collected reviews and stops the affected store on HTTP 401, 403 or 429 without trying another store endpoint.

The worker's bounded keyword search for [Market Discovery](../../docs/useCases/research/marketDiscovery.md) adapts the [UniStudents market research worker and Spain config](https://github.com/UniStudents/social-media-playground/tree/ec926b246e5ebc52eb5249f89087f52bfe8e6c7c/unistudents-market-research). Apple search adds names and publishers via a batch lookup in the same storefront and retains the original ID, position and link if a listing is unavailable. Google Play supplies names and publishers from the search results when present.
