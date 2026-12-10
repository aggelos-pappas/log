---
name: log-tiktok-video-research
description: "Researching public TikTok videos. A log play (docs/useCases/tiktok/videoResearch.md): Find videos for a literal query or hashtag and export their full details in one JSON file using Log's bundled extractor."
when_to_use: "Use when the owner asks for this, in words like: \"find TikTok profiles\", \"export videos with this hashtag\", \"search TikTok for this query\""
metadata:
  summary: "Researching public TikTok videos"
---

# Researching public TikTok videos

This is the log play `tiktok/videoResearch`. Before anything else, call the log MCP tool `getGuide({ useCase: "tiktok/videoResearch" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Find videos for a literal query or hashtag and export their full details in one JSON file using Log's bundled extractor.

How the owner asks for it: "find TikTok profiles", "export videos with this hashtag", "search TikTok for this query"

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | Read the TikTok guide and select the saved account | `getGuide` { useCase: "tiktok/videoResearch" } | The account and query or canonical video URL are known |
| 1 | Open the saved account browser for a query | `inspectStart` { account, url: "https://www.tiktok.com/", detach: true } | The session is open. If the call returns a job, follow it to completion before exporting |
| 2 | Export full details or preview video cards | `tiktokScrapeLive` { account, query, mode, output, confirmLive: true, json: true } or `tiktokScrape` { account, url, mode, output, json: true }. For preview only, run `log tiktok search --account <name> --query <text> --live --json` | Follow any job until it stops. The export records videos, failures, pending links, extractionComplete and coverage |
| 3 | Report the evidence and limits | the reply to the owner | Give the output path, extracted count, failures and incomplete coverage. For profiles, count distinct creators separately from seed videos |

A request to find TikTok profiles goes straight from `inspectStart` to `tiktokScrapeLive` with `mode: "profiles"`. Log runs its own discovery in the same account browser. Use the saved account selected in step 0, the literal query, and the requested output path. Use `now: true` only when the owner requests skipping the launch gap.

For example, after opening the saved account browser, call `tiktokScrapeLive({ account: "<saved account>", mode: "profiles", query: "uni", output: "./runs/uni-profiles.json", confirmLive: true, json: true })`.

In profiles mode, `limit` caps seed videos. It does not set a profile count. Report how many distinct creators the export contains.

Reuse the open account browser for later queries. Log keeps it open during and after the export. A single canonical URL needs only the internal engine. Search accepts a literal leading hash; it does not guarantee every returned video carries that exact hashtag. Check the extracted hashtags when exact membership matters. Limit is 1–100 videos and pages is 1–10 browser batches. Detail objects preserve the upstream extractor format, including string IDs, nested media and nulls.

No localhost extractor service is needed. Stop on a refusal, checkpoint, cooldown or rate limit. Preserve partial exports and pending links; do not retry through another identity or provider. Raw session evidence stays in the private runtime.

Use broad mode for seed videos and top-level comments, profiles mode for recent videos by each seed creator, and competitor mode for nested replies with a combined comment and reply cap of 1,000 per video. Use `--resume` with the same input and output file to continue failed and pending links through the account governor.

## Related

- [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [TikTok implementation](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/tiktok/README.md)
