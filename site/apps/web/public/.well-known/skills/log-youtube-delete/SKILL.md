---
name: log-youtube-delete
description: "Deleting a video on YouTube. A log play (docs/useCases/youtube/delete.md): Delete one of the account's own YouTube videos for good, through the account's own browser (the `youtubeDelete` flow). YouTube's own answer decides (rule 73). There is no undo."
when_to_use: "Use when the owner asks for this, in words like: \"delete the youtube video\", \"take it down from youtube\", \"remove the test video from the channel\""
metadata:
  summary: "Deleting a video on YouTube"
---

# Deleting a video on YouTube

This is the log play `youtube/delete`. Before anything else, call the log MCP tool `getGuide({ useCase: "youtube/delete" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Delete one of the account's own YouTube videos for good, through the account's own browser (the `youtubeDelete` flow). YouTube's own answer decides (rule 73). There is no undo.

How the owner asks for it: "delete the youtube video", "take it down from youtube", "remove the test video from the channel"

## Run it from a fresh context

Say: **"go on docs/useCases/youtube/delete.md"**, with the video's id or link. The agent reads this page and runs the steps.

## The steps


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

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Posting a video on YouTube](../log-youtube-post/SKILL.md) · [YouTube's calls](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/youtube/README.md)
