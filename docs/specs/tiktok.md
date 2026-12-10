---
title: "TikTok"
---

# TikTok

TikTok account sessions and recorded browser video search. Rules 83, 117 and 123.

## Recorded browser search

### REQ-TIKTOK-07: Full video exports preserve the bundled upstream scraper schema

`log tiktok scrape` accepts either a query or a canonical video/photo link. Query discovery uses the existing browser search command. Each discovered link is extracted sequentially by the shared governed TikTok engine using the bundled omkarcloud signer, single-request transport and `parsers.video` normalizer. The adapter sends the selected account’s cookies and configured proxy. Upstream video fields are preserved in the collection's `videos` array. Collection metadata records failures, pending links and bounded search coverage. An output file is atomically checkpointed after every attempted extraction. Refusals, rate limits, server errors and connection failures stop further engine calls. Platform blocks update the shared governor cooldown.

Checked by: code, schema-preservation checks and live bundled extraction

The [scrape command](../../src/cli/tiktok/scrape.ts) keeps the account browser open during and after detail extraction so later queries can reuse the same session.

Broad mode exports top-level comments. Competitor mode also follows reply cursors and nests normalized replies under each parent. On the 1,001st distinct comment or reply for a video, extraction stops with `videoCommentLimitReached` and retains the first 1,000. A failed comment or reply request retains the video and collected comments and records the link as a failure with incomplete coverage.

Profiles mode requires a query and records the four latest available videos under `recentVideos` on the first seed from each creator. A blank signed creator-posts response is retried once on the same session before the unsigned creator list request. A creator-specific refusal is recorded on the seed. An account refusal still stops extraction.

An explicit `--resume` reads the existing `--output` file for the same account, mode and input and processes failed and pending links through the normal governor. It skips unavailable links and videos that reached the competitor limit. Search collects at most 100 videos and 10 batches. Broad and profiles pause before every group of 30 additional seeds.

### REQ-TIKTOK-05: Text and hashtag searches use the existing account browser

The inspect handler focuses an editable Search control or activates its opener, then waits for a focused editable searchbox, textbox or combobox before typing. Search checks the exact `q` value against the browser location captured for each results step. Inspect replies keep the redacted URL. The private step recording retains the full location and, for search submission, the focused value and active suggestion immediately before Enter.

`log tiktok search` accepts a nonempty query, including a leading hashtag, and requires `--live`: typing into the account's own Search control is browser input. It types the query in the open TikTok account's inspect session, opens the Videos tab and only then records results. The shared inspect command owns typing, motion and captures. A missing session is refused. The search command does not create an independent authenticated client.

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

tiktok is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES. Both platform pickers in `log launch` and the platform validation in `log setup` use PLATFORMS. Guided TikTok setup adds the local account, shows the shared browser sign-in steps and reports sign-in as pending. The saved session can then be checked from launch or with `log tiktok session check`.

Checked by: code and SubQ
