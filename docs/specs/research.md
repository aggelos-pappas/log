---
title: "Offline research analysis"
---

# Offline research analysis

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
