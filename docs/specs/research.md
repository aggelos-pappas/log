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

## REQ-RESEARCH-06: Separate market discovery workflow

The [market discovery play](../useCases/research/marketDiscovery.md) begins with a supplied country and sector. The host scopes and reads public institutional sources and uses the existing TikTok and Reddit collectors to discover discussion. Store discovery submits one bounded keyword query for the selected storefront through the vendored worker. Search snapshots retain query, position, listing ID, timing and stop status in the private workspace. Store result order reflects the search response.

The host reconciles product identity and prepares a cited summary and inventory. The [inventory implementation](../../src/research/marketDiscovery/index.ts) validates the submitted structure and workspace references and rejects duplicate listing IDs within a snapshot. It saves the snapshot in the existing SQLite state store and returns a reference for JSON export. MCP returns bounded base64 pages of the saved UTF-8 JSON with byte offsets. The terminal full export returns the same JSON in one document. The App Store worker uses a batched storefront lookup to add titles and publishers while preserving search order and unresolved IDs. Saved listing IDs can seed a later app analysis. The initial workflow uses bounded, host-guided collection and has no adoption estimator.

## REQ-RESEARCH-07: Single-command market collection

The [market run machine](../../src/research/marketDiscovery/run.ts) accepts country, sector, discussion days, source targets and a shortlist size. Discovery collects institutional context, Reddit threads and seed searches in both storefronts. When a qualifying discussion reveals a subreddit, the run downloads that subreddit's 365-day listing through the account's direct-API engine (`log reddit read posts`, no browser) and keeps it as evidence; the listing is the whole one the engine returns, and a partial listing is kept and reported. Named follow-up searches Reddit, TikTok and both storefronts for the shortlist. Local queries, terms, communities and institutional citations are supplied per run. The run uses existing account-backed collectors and explicit live confirmation. A stopped source remains stopped in later stages, and coverage includes each named query's outcome.

The [discussion screen](../../src/research/marketDiscovery/discussionDiscovery.ts) groups original posts and replies by native root ID, then checks the primary UTC window, country and workflow evidence. It indexes observed product terms and can admit a site, extension or named tool directly from discussion. The export retains citations and private batch references. Store listings can enrich those leads. Candidate collection and verified product analysis remain separate workflows.

Named Reddit follow-up runs a quoted sitewide tool query and an unquoted sitewide query with market context for related hits. For each configured or qualifying discovered subreddit, the run downloads its 365-day listing through the direct-API engine (no browser) up to a five-listing budget, keeps the posts that mention the tool, and records the remaining subreddits as coverage gaps; only when the direct-API listing path is unavailable does it fall back to an unquoted query scoped to that subreddit. The listing is the whole one the engine returns, and a partial listing is kept and reported. The export preserves the full-listing coverage and search hits with their query and scope. Named evidence requires the tool mention in a captured post or reply. The run reads up to two distinct threads per tool and honors source stops.

Discovery samples dated candidates from the configured communities before sitewide search fills the remaining target. The full-thread screen still determines relevance. A stopped listing ends Reddit collection and records what was observed. TikTok launch failures carry the governor's reported reason into coverage when it is available.
