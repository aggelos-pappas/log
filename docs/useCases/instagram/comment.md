# Commenting on Instagram

Comment on one post or Reel, or delete a comment, on the direct-API engine through vendor/instagrapi (`media_comment`, `comment_bulk_delete`). No browser. Instagram's own answer decides: a comment counts only when the answer names it, and its id comes back so it can be deleted.

How the owner asks for it: "comment on this instagram post", "leave a comment on their reel", "delete that comment on instagram"

## Run it from a fresh context

Say: **"go on docs/useCases/instagram/comment.md"**, with the post's link and the comment. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["0. The account is still signed in to Instagram<br/><i>instagramSessionCheck</i>"]
  s1["1. Check it without sending<br/><i>instagramComment</i>"]
  s2["2. Show the owner the comment, and get a yes<br/><i>the reply to the owner</i>"]
  s3["3. Comment<br/><i>instagramCommentLive</i>"]
  s4["4. Tell the owner what came back<br/><i>the reply to the owner</i>"]
  s5["5. To delete one, check it without sending<br/><i>instagramCommentDelete</i>"]
  s6["6. Delete it, once the owner said so<br/><i>instagramCommentDeleteLive</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
  s4 --> s5
  s5 --> s6
```
<!-- /stepsDiagram -->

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

- Up: [All use cases](../README.md)
- [The Instagram platform](../../platforms/instagram/README.md) · [Changing an Instagram profile](profile.md)
