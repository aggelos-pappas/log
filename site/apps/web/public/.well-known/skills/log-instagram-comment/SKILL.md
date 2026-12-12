---
name: log-instagram-comment
description: "Commenting on Instagram. A log play (docs/useCases/instagram/comment.md): Comment on one post or Reel, or delete a comment, on the direct-API engine through vendor/instagrapi (`media_comment`, `comment_bulk_delete`). No browser. Instagram's own answer decides: a comment counts only when the answer names it, and its id comes back so it can be deleted."
when_to_use: "Use when the owner asks for this, in words like: \"comment on this instagram post\", \"leave a comment on their reel\", \"delete that comment on instagram\""
metadata:
  summary: "Commenting on Instagram"
---

# Commenting on Instagram

This is the log play `instagram/comment`. Before anything else, call the log MCP tool `getGuide({ useCase: "instagram/comment" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Comment on one post or Reel, or delete a comment, on the direct-API engine through vendor/instagrapi (`media_comment`, `comment_bulk_delete`). No browser. Instagram's own answer decides: a comment counts only when the answer names it, and its id comes back so it can be deleted.

How the owner asks for it: "comment on this instagram post", "leave a comment on their reel", "delete that comment on instagram"

## Run it from a fresh context

Say: **"go on docs/useCases/instagram/comment.md"**, with the post's link and the comment. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The account is still signed in to Instagram | `instagramSessionCheck` { account } | Instagram answered loggedIn |
| 1 | Check it without sending | `instagramComment` { account, post, text } | the dry run names the post and the comment |
| 2 | Show the owner the comment, and get a yes | the reply to the owner | the owner approved this comment on this post |
| 3 | Comment | `instagramCommentLive` { account, post, text, approvedBy, confirmLive: true } | Instagram's answer named the comment's id |
| 4 | Tell the owner what came back | the reply to the owner | the comment's id and how to delete it, or Instagram's refusal as it was given |
| 5 | To delete one, check it without sending | `instagramCommentDelete` { account, post, id } | the dry run names the post and the comment's id |
| 6 | Delete it, once the owner said so | `instagramCommentDeleteLive` { account, post, id, approvedBy, confirmLive: true } | Instagram answered ok |

## What to know

- **The post is its link or its code** (instagram.com/p/<code>/ or /reel/<code>/).
- **Comments on strangers' posts go out a few a day, minutes apart** (rule 94).
- **A refusal stops the run.** Nothing is retried (rule 94).

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [The Instagram platform](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/instagram/README.md) · [Changing an Instagram profile](../log-instagram-profile/SKILL.md)
