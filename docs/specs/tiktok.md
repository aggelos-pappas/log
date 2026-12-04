---
title: "TikTok"
---

# TikTok

TikTok account sessions and recorded browser video search. Rules 83, 117 and 123.

## Recorded browser search

### REQ-TIKTOK-07: Full video exports preserve the bundled upstream scraper schema

`log tiktok scrape` accepts either a query or a canonical video/photo link. Query discovery uses the existing browser search command. Each discovered link is extracted sequentially by the shared governed TikTok engine using the bundled omkarcloud signer, single-request transport and `parsers.video` normalizer. The adapter sends the selected account’s cookies and configured proxy. Upstream video fields are preserved in the collection's `videos` array. Collection metadata records failures, pending links and bounded search coverage. An output file is atomically checkpointed after every attempted extraction. Refusals, rate limits, server errors and connection failures stop further engine calls. Platform blocks update the shared governor cooldown.

Checked by: code, schema-preservation checks and live bundled extraction

Scrapes and engine detail lookups without a mode fetch video metadata only. Broad mode exports top-level comments and permits up to 100 comment requests per video. Competitor mode also follows reply cursors and nests normalized replies under each parent, with up to 1,100 comment and reply requests combined per video. Attempting to exceed either request budget stops extraction with `videoCommentRequestLimitReached`. On the 1,001st distinct comment or reply in competitor mode, extraction stops with `videoCommentLimitReached` and retains the first 1,000. A failed comment or reply request retains the video and collected comments and records the link as a failure with incomplete coverage.

Profiles mode requires a query and records the four latest available videos under `recentVideos` on the first seed from each creator. A blank signed creator-posts response is retried once on the same session before the unsigned creator list request. A creator-specific refusal is recorded on the seed. An account refusal still stops extraction.

If discovery stops with a refusal after finding links, `--output` saves those links as pending and the command exits nonzero before extraction. An explicit `--resume` requires the existing `--output` file to name the same account, mode and input. It validates the saved discovery count and URL scope, deduplicates by video ID, then processes failed and pending links through the normal governor. It skips unavailable links and videos that reached a comment limit. Fresh and resumed runs hold an exclusive output lock for the entire run. If a process terminates without releasing its lock, remove the empty `<output>.lock` directory after verifying the process has exited. Search collects at most 100 videos and 10 batches. Broad and profiles pause before every group of 30 additional seeds. Scrape leaves the existing inspect session open.

### REQ-TIKTOK-05: Text and hashtag searches use the existing account browser

Search checks the exact `q` value and the video results path against the browser location captured for each results step. Inspect replies keep the redacted URL and the private step recording retains the full location.

`log tiktok search` accepts a nonempty query, including a leading hashtag, and requires `--live` to navigate directly to the video results URL in the open TikTok account's inspect session. The shared inspect command owns navigation, motion and captures. Search refuses a missing or replaced session.

Checked by: code and live browser

### REQ-TIKTOK-06: Search results preserve source identifiers and collection limits

Results retain string video IDs, canonical links, creator handles and available card metadata. Limits are 1–100 returned videos and 1–10 recorded batches, with defaults of 20 and 1. Duplicate IDs are merged in observed order. The JSON reports the stopping reason and does not claim exhaustive coverage. A recorded TikTok HTTP 429, checkpoint, login redirect or browser error stops collection. Already collected results are retained when a later batch fails.

Checked by: code, extractor tests and live browser

## The account's session

### REQ-TIKTOK-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, TIKTOK, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-TIKTOK-02: The engine runs the account through the shared platform kit

Every TikTok call goes through `python/tiktokApi/engine.py` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-TIKTOK-03: TikTok's own answer is what gets recorded

`log tiktok session check` sends nothing, and writes TikTok's own answer to the account's sessionState. Refreshed cookies for .tiktok.com are merged back into the row.

Checked by: code and SubQ

## Wiring

### REQ-TIKTOK-04: The platform is wired into the CLI and the direct-API routes

tiktok is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ
