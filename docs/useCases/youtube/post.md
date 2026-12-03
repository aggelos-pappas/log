# Posting a video on YouTube

Publish one video to the account's YouTube channel with a title, a description and the altered content answer, through the account's own browser (the `youtubePublish` flow), so YouTube Studio's own page makes the BotGuard-signed calls the cookie engine can't. YouTube's own answers decide each step (rule 73). It publishes as a private video with AI disclosed, the recorded choices.

How the owner asks for it: "post this on youtube", "upload the video to youtube", "put it on the channel", "publish it on youtube"

## Run it from a fresh context

Say: **"go on docs/useCases/youtube/post.md"**, with the video file, the title and the description. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. The account is still signed in to YouTube Studio<br/><i>youtubeSessionCheck</i>"]
  s1["1. Show the owner the video, the title, the description, the visib…<br/><i>the reply to the owner</i>"]
  s2["2. Check it without sending<br/><i>youtubePost</i>"]
  s3["3. Publish it (runs the youtubeFlowPublish flow in the browser)<br/><i>youtubePostLive</i>"]
  s4["4. Tell the owner what came back<br/><i>the reply to the owner</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
```
<!-- /stepsDiagram -->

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

- Up: [All use cases](../README.md)
- [Deleting a video on YouTube](delete.md) · [YouTube's calls](../../platforms/youtube/README.md)
