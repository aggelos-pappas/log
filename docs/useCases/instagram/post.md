# Posting a video as an Instagram Reel

Post one video on the account's Instagram as a Reel, with a caption, a cover and the people in it tagged, on the direct-API engine through vendor/instagrapi (`clip_upload`). No browser. Instagram's own answer decides: the Reel's link comes back, or the run stops.

How the owner asks for it: "post this on instagram", "put the video on instagram as a reel", "post it to instagram with this caption", "post this reel and tag them"

## Run it from a fresh context

Say: **"go on docs/useCases/instagram/post.md"**, with the video file, the caption, and the cover and handles to tag if there are any. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. The account is still signed in to Instagram<br/><i>instagramSessionCheck</i>"]
  s1["1. Check it without sending: the file, the caption's limits, the c…<br/><i>instagramPost</i>"]
  s2["2. Show the owner the video, the caption and the tags, and get a y…<br/><i>the reply to the owner</i>"]
  s3["3. Post it<br/><i>instagramPostLive</i>"]
  s4["4. Tell the owner what came back<br/><i>the reply to the owner</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The account is still signed in to Instagram | `instagramSessionCheck` { account } | Instagram answered loggedIn |
| 1 | Check it without sending: the file, the caption's limits, the cover and the tags | `instagramPost` { account, video, caption, cover, tag } | the dry run names the video, caption, cover and tags, and says there is no AI label |
| 2 | Show the owner the video, the caption and the tags, and get a yes | the reply to the owner | the owner approved this video and this caption, posted with no AI label |
| 3 | Post it | `instagramPostLive` { account, video, caption, cover, tag, approvedBy, confirmLive: true } | Instagram configured the Reel and its link, `https://www.instagram.com/reel/<code>/`, came back |
| 4 | Tell the owner what came back | the reply to the owner | the Reel's link, or Instagram's refusal as it was given |

## What to know

- **The AI label can't be set.** The vendored instagrapi has no per-post AI-info field, and log has no recording of the call Instagram's app makes for it. `--aiLabel` is refused with `aiLabelUnsupported` and nothing is posted. When the owner wants the label, say so and wait: never post the Reel without it. Wiring it needs a recording of the app's configure call first (rule 29). instagrapi's `account_set_ai_info` is a different thing, a profile-wide label, and isn't wired.
- **Limits are checked before anything is sent.** An MP4 or MOV; a caption of at most 2200 characters, 30 hashtags and 20 @mentions; at most 20 people tagged; a JPEG cover.
- **Without a cover, a frame one second in is used**, cut with imageio-ffmpeg.
- **A post can take minutes.** Instagram transcodes the video before it takes the caption, and instagrapi waits for it, so the account's session host waits up to 30 minutes for a post's answer.
- **A refusal stops the run.** Nothing is retried (rule 94); a challenge or rate limit stops the account until the owner says so.

## Related

- Up: [All use cases](../README.md)
- [The Instagram platform](../../platforms/instagram/README.md) · [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
