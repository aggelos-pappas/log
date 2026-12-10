---
title: "Research collection and analysis"
---

# Research collection and analysis

## REQ-RESEARCH-01: Saved export normalization

`log research analyze` reads saved Reddit bridge or JSON CLI results for a thread, subreddit listing, or home feed. TikTok inputs include the detail collection from `log tiktok scrape` on main and the comments, replies and discovery extensions in PR #6. Both scraper formats use version `1.0`. The adapter reads the actual mode, nested rows, failure records and checkpoint flags. Creator profile expansion identifies the seed video and preserves the query as context for the seed.

Coverage observations describe each saved input independently. An item can have partial comments in an early checkpoint and observed comments in a later one. `observedEmpty` means the collector observed zero within the identified scope. `partial` means the scope stopped or the export failed to establish completeness despite a retrieval attempt. `unavailable` means the mode or a recorded failure prevented retrieval. `unknown` means the export provides too little information about retrieval. Reddit thread completeness uses the saved unique row count and reported total. TikTok competitor reply arrays imply that the collector reached the reply phase. An interrupted competitor run can still contain useful replies. An empty array created before a failed request cannot establish empty coverage.

## REQ-RESEARCH-02: Deterministic story ranking

The ranker uses lexical topic overlap, with discounted context from parent posts and explicit video shares. Dates must fall within the inclusive UTC window. Undated rows are omitted from ranking. Weighted log engagement is normalized within platform and origin or audience cohorts of relevant candidates. The total is 75% relevance, 17% recency and 8% engagement. Score components are emitted for each ranked item. Stories join explicit relationships first and use shared non-topic terms and exported entities for text grouping. Each story uses its top evidence score and selects up to five representatives. Author groups are leads for checking independence. The host assesses whether they genuinely corroborate a claim. Saved exports do not identify multiple ranked query streams suitable for reciprocal rank fusion.

Design references include Last30Days' [signals](https://raw.githubusercontent.com/mvanhorn/last30days-skill/main/scripts/lib/signals.py), [fusion](https://github.com/mvanhorn/last30days-skill/blob/main/skills/last30days/scripts/lib/fusion.py), [clustering](https://raw.githubusercontent.com/mvanhorn/last30days-skill/main/scripts/lib/cluster.py) and [host synthesis](https://github.com/mvanhorn/last30days-skill/blob/main/skills/last30days/references/synthesis.md).

## REQ-RESEARCH-03: Offline CLI and host synthesis

Run from the repository root with its locked dependencies installed.

```sh
bun bin/log.ts research analyze --topic "heat pump defrost" --from 2026-11-20 --to 2026-11-30 --input docs/examples/research/reddit.json --input docs/examples/research/tiktokLegacy.json --input docs/examples/research/tiktokPartial.json --input docs/examples/research/tiktokResumed.json --input docs/examples/research/tiktokProfiles.json > evidence.json
```

The example inputs use synthetic excerpts and identifiers. The [example brief](../examples/research/brief.md) follows the [host synthesis skill](../../skills/researchBrief/SKILL.md).

Implementation anchors are [normalization](../../src/research/analysis/normalize.ts), [ranking and grouping](../../src/research/analysis/index.ts), and [CLI](../../src/cli/research/index.ts).

## REQ-RESEARCH-04: MCP collection, private evidence and synthesis

The [cited research play](../useCases/research/citedBrief.md) starts at `logSearch` and `logGet` for `research.analyze.evidence`. The host runs the play's existing MCP tools and follows their job results. Each [Reddit search](../../src/cli/reddit/search.ts) submits one query from the signed-in global home page through shared browser inspection and returns visible Posts results in display order. The host combines individual searches with subreddit listings, expands discovery from relevant hits and reads the deduplicated threads sequentially with the existing Reddit post and comments reader. TikTok uses recorded query discovery and extracts evidence in the selected mode (`profiles`, `competitor` or `broad`) through the authorized browser and detail engine.

Evidence mode stores collector exports and metadata in the selected workspace's `log.db`. Its opaque references work in that workspace and carry collection limits, timestamps, stops and failure information. Reddit search also returns the links needed to continue the play. A search result link counts as discovered. A returned thread payload counts as read even when comment collection stops partway through. The TikTok count includes unique video records, with eligible relevant records counted separately. Query result cards retained after a discovery stop can lack a usable date. Partial evidence remains eligible for ranking when it meets the same date and relevance rules.

`researchAnalyzeEvidence` returns structured pages of ranked stories, coverage and story evidence with citation IDs and permalinks. The host checks evidence for support, conflict and independence, then writes the synthesis in chat or on the report surface. Story grouping and lexical scores establish reading order. Synthesis distinguishes observed material, user reports, conflicting claims and unknowns. A source that stopped before producing an evidence reference is reported using the tool's stop status.

## REQ-RESEARCH-05: Four-source app research

The cited research play uses TikTok and Reddit discovery for apps, companies and other topics unless the user narrows the sources. Store review collection applies only when a specific app is in scope. The host verifies official listing IDs against the publisher and uses a common date window. `log research app reviews` and `researchAppReviews` take a storefront country, language, and at least one verified store ID. Log invokes the [vendored store worker](../../vendor/unistudentsAppResearch/store.js) for public listings and bounded review pages, without a social account session. MCP callers can follow collection progress through `jobStatus`.

The [collector](../../src/research/appReviews/index.ts) stores an evidence reference per attempted store, with the stop reason, written review count, and available aggregate rating data. A blocked or rate-limited store stops at the refusal. Already collected rows remain available and an unaffected source can continue. The App Store request is capped at 300 written reviews and Google Play at eight pages. Featured-only, limited and interrupted collection are reported as incomplete even when they return reviews.

The analyzer merges store reviews with TikTok and Reddit evidence using the same inclusive UTC window. A review on the verified listing gets contextual relevance from the app name even when its text omits that name. Store ratings accompany reviews and do not count as engagement. Listing ratings and dated written review samples have separate coverage. A review citation includes its store, app ID and review ID and may point to the app listing when a review link is unavailable.
