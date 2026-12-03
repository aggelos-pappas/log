# Deleting a video on YouTube

Delete one of the account's own YouTube videos for good, through the account's own browser (the `youtubeDelete` flow). YouTube's own answer decides (rule 73). There is no undo.

How the owner asks for it: "delete the youtube video", "take it down from youtube", "remove the test video from the channel"

## Run it from a fresh context

Say: **"go on docs/useCases/youtube/delete.md"**, with the video's id or link. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. The account is still signed in to YouTube Studio<br/><i>youtubeSessionCheck</i>"]
  s1["1. Show the owner which video goes (its id and title) and get a yes<br/><i>the reply to the owner</i>"]
  s2["2. Check it without sending<br/><i>youtubeDelete</i>"]
  s3["3. Delete it (runs the youtubeFlowDelete flow in the browser)<br/><i>youtubeDeleteLive</i>"]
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
| 1 | Show the owner which video goes (its id and title) and get a yes | the reply to the owner | the owner approved deleting this video for good |
| 2 | Check it without sending | `youtubeDelete` { account, id } | the dry run names the video and says it would delete it in the account's browser |
| 3 | Delete it (runs the `youtubeFlowDelete` flow in the browser) | `youtubeDeleteLive` { account, id, approvedBy, confirmLive: true } | `video/delete` answered `success: true`; the flow ran done |
| 4 | Tell the owner what came back | the reply to the owner | the flow's result, or YouTube's refusal as it came |

## What the runs taught

- **The checkbox is ticked with the keyboard.** In "Permanently delete this video?" the mouse can't land on "I understand…" (`the point is on nothing`), so the flow presses Tab, which focuses it, and Space, which ticks it (inspect 20261203T205029, steps 27-28). If it isn't ticked, Delete forever stays disabled and nothing is deleted.
- **The id is the 11 characters** after `watch?v=` or in the video's Studio link; anything else is refused (`itemIdInvalid`).
- **The answer decides (rule 73).** Delete forever waits for `video/delete`'s `success: true`; anything else fails the flow with nothing retried (rule 94).

## Related

- Up: [All use cases](../README.md)
- [Posting a video on YouTube](post.md) · [YouTube's calls](../../platforms/youtube/README.md)
