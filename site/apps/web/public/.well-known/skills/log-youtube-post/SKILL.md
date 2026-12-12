---
name: log-youtube-post
description: "Posting a video on YouTube. A log play (docs/useCases/youtube/post.md): Publish one video to the account's YouTube channel with a title, a description and the altered content answer, through the account's own browser (the `youtubePublish` flow), so YouTube Studio's own page makes the BotGuard-signed calls the cookie engine can't. YouTube's own answers decide each step (rule 73). It publishes as a private video with AI disclosed, the recorded choices."
when_to_use: "Use when the owner asks for this, in words like: \"post this on youtube\", \"upload the video to youtube\", \"put it on the channel\", \"publish it on youtube\""
metadata:
  summary: "Posting a video on YouTube"
---

# Posting a video on YouTube

This is the log play `youtube/post`. Before anything else, call the log MCP tool `getGuide({ useCase: "youtube/post" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Publish one video to the account's YouTube channel with a title, a description and the altered content answer, through the account's own browser (the `youtubePublish` flow), so YouTube Studio's own page makes the BotGuard-signed calls the cookie engine can't. YouTube's own answers decide each step (rule 73). It publishes as a private video with AI disclosed, the recorded choices.

How the owner asks for it: "post this on youtube", "upload the video to youtube", "put it on the channel", "publish it on youtube"

## Run it from a fresh context

Say: **"go on docs/useCases/youtube/post.md"**, with the video file, the title and the description. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The account is still signed in to YouTube Studio | `youtubeSessionCheck` { account } | YouTube answered loggedIn with the channel's name |
| 1 | Show the owner the video, the title, the description, the visibility and whether AI was used, and get a yes | the reply to the owner | the owner approved this video and these fields |
| 2 | Check it without sending | `youtubePost` { account, video, title, description, alteredContent: true } | the dry run names the file and the fields, and says it would publish in the account's browser |
| 3 | Publish it (runs the `youtubeFlowPublish` flow in the browser) | `youtubePostLive` { account, video, title, description, alteredContent: true, approvedBy, confirmLive: true } | `upload/createvideo` answered a `videoId` and the Save `metadata_update` answered `UPDATE_SUCCESS`; the flow ran done |
| 4 | Tell the owner what came back | the reply to the owner | the flow's result, or YouTube's refusal as it came |

## What the runs taught

- **The cookie engine can't post; the browser does.** Studio attaches a BotGuard answer to `createvideo` and every `metadata_update`, which the cookie engine can't make (and log never forges). Two cookie posts on 2026-12-03 got `createvideo` HTTP 200 with no `videoId`. So `log youtube post --live` runs the `youtubePublish` flow in the account's browser, where Studio's page makes the signed calls. `docs/platforms/youtube/README.md` has the detail.
- **Only the recorded choices.** Private visibility, the default channel, a normal video, altered content disclosed ("Yes, AI was used", so `--alteredContent` is required). Unlisted, public, `--short`, another `--channel` and "No, AI wasn't used" are refused (`youtubeFieldNotRecorded`); record each with `log inspect` to add it (rule 29).
- **The answer decides (rule 73).** The flow waits for `upload/createvideo`'s `videoId` on Select files, and the Save `metadata_update`'s `UPDATE_SUCCESS`; anything else fails the flow with nothing retried (rule 94).

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Deleting a video on YouTube](../log-youtube-delete/SKILL.md) · [YouTube's calls](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/youtube/README.md)
