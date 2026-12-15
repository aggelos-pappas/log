# Map cards

Cards are what the map shows when you click a platform. Each card type has one definition in [types.ts](types.ts), one loader on the dev server in [server.ts](server.ts), and one renderer in the browser. [index.ts](index.ts) wires them together.

```
click a platform card  →  loadCards(platform)  →  GET /api/cards/<platform>  →  server.ts reads log.db
                       ←  renderCard(card)     ←  { cards, source }          ←
```

Every card is laid out in the card grid, which has no visible frame of its own. Each rendered card gets its own liquid glass shape behind it, so it looks like the platform cards. Click the empty space around the cards, or press Escape, to go back to the platforms.

## Where the data comes from

The cards read log's private store only. The dev server opens the workspace `log.db` (`~/.logCli/log.db` by default) through log's own readers. It never calls a platform. Because log.db is opened with `bun:sqlite`, the dev server runs under Bun (`bun --bun vite`).

| Platform | Store | Reader |
| --- | --- | --- |
| X (`twitter`) | `engineState`, store `xNotifications` | `readNotificationStore` + `queryNotifications` in `src/twitter/notification/feed/client.ts` |
| Any platform | `chats`, `messages`, `memberships`, `identities`, `identityProfiles`, `attachments`, `accounts` | `groupChatCards` in [chatServer.ts](chatServer.ts) |

## Card types

All three X like cards share one shape, `TwitterLikeCard`. The server picks the type from the data, and one renderer ([twitterLike.ts](twitterLike.ts)) draws all three in Satoshi. Every profile picture gets the same lit glass edge as the platform logos.

| Field | Type | From the stored rows |
| --- | --- | --- |
| `type` | `"twitterLike" \| "twitterLikeMedia" \| "twitterLikeGroup"` | see below |
| `platform` | `"twitter"` | |
| `id` | `string` | the group key: `notification:<notificationId>:<postId>`, or `post:<postId>:<day>` for unrolled engagers |
| `account` | `string` | the log account the notifications belong to |
| `at` | `string \| null` | the newest `at` in the group (ISO time) |
| `people` | `CardPerson[]` | one per row in the group, in stored order |
| `post.id` | `string \| null` | `postId` |
| `post.text` | `string \| null` | `postText` |
| `post.url` | `string \| null` | `postUrl` |
| `post.isReply` | `boolean` | `postReplyTo` is set, or the text starts with an @mention |
| `post.media` | `CardMedia[]` | `postMedia` |

`CardPerson` is `{ name, handle, pictureUrl, verified, followers, followsYou }`, taken from the row's fields of the same names.

`CardMedia` is `{ type, url, width, height }`. `type` is X's own media type (`photo`, `video` or `animated_gif`), and `url` is the image, or a video's still frame.

Rows are grouped the way X groups them. Likes that arrived in one X notification share a `notificationId`, so they become one card.

### `twitterLike`

One person liked your post or reply, and the post has no media. It is laid out like X's own notification row:

- A pink heart, then the person's round picture.
- **Name**, a blue tick if they are verified, "liked your post" (or "liked your reply"), then when it happened: `5m` or `3h` within a day, otherwise `Dec 11`.
- The post's text in grey, up to three lines. A reply's leading @mentions are hidden, as X does.

### `twitterLikeMedia`

The same as `twitterLike`, but the liked post has a photo, video or GIF. The first item shows as a rounded square on the right, with a play mark on a video or GIF. The server picks this type when one person liked it and `postMedia` has at least one item.

### `twitterLikeGroup`

Several people liked the same post in one notification. Their pictures sit in a row, up to 8. The line reads "**A** and **B** liked your post" for two people, or "**A** and N others liked your post" for more. Each name has its blue tick when they are verified. If the post has media it shows on the right, as in `twitterLikeMedia`.

### The post embed

When the liked item is one of your posts (`post.isReply` is false) and `post.id` is known, the card shows the post itself in place of the grey text line. This works on all three types. A reply's card keeps the text line.

The embed is drawn by the map, not by X's iframe, so it uses the card's own look: Satoshi, the dark glass panel, and the glass edge on the author's picture. Its data is the same data X's embedded post loads. X's embed script (`platform.twitter.com/embed/embed.Tweet.*.js`) reads `GET https://cdn.syndication.twimg.com/tweet-result?id=<id>&lang=en&token=<token>`, where `token` is `((id / 1e15) * π)` written in base 36 with every `0` and `.` removed. The dev server makes that same public request at `/api/x/post?id=<id>` ([xPostServer.ts](xPostServer.ts)), with no account and no cookies. It keeps each answer for 10 minutes.

`XPost`, as the route returns it:

| Field | Type | From X's embed data |
| --- | --- | --- |
| `id` | `string` | `id_str` |
| `text` | `string` | `text` within `display_text_range`, with the media link removed and other links shown as their display URL |
| `at` | `string \| null` | `created_at` |
| `likes` | `number \| null` | `favorite_count` |
| `replies` | `number \| null` | `conversation_count` |
| `author` | `{ name, handle, pictureUrl, verified }` | `user` (`is_blue_verified` for the tick) |
| `media` | `CardMedia[]` | `mediaDetails` |
| `quoted` | `XPost \| null` | `quoted_tweet`, drawn as a smaller post inside |

Up to four media items show as X lays them out: one full width, two side by side, three with the first tall, or a 2×2 grid. Videos and GIFs get a play mark. If the route fails, or X says the post is gone, the card keeps its grey text line.

The X view loads the newest 24 cards across all three types. The grid scrolls when they don't fit, and the glass follows it.

### `chatMessage`

The newest message in a chat, laid out like an iOS notification. It works for any platform: `platform` comes with the card, and the badge, colour and logo follow it. Group chats come first. Every platform's view lists its 24 group chats with the newest messages. The X view mixes them in with the like cards, newest first.

- A round picture of the sender on the left, from their stored profile picture (`identityProfiles.avatarHash`, served at `/api/avatar/<hash>`), or their initial when there is none. The platform's badge sits in its bottom-right corner: a small rounded square in the platform's colour with its white logo, from [platformBrands.ts](../platformBrands.ts).
- The sender's name in bold, or "You" when you sent it, with its age on the right ("57m ago", "3h ago", "2d ago", then "Nov 29").
- Where it was said: the group's name, or "You, A and N others" built from the group's members.
- The message's text, up to two lines, or what they sent: "Sent a post" (the message is only an X post link), "Sent a picture", "Sent a video", "Sent a GIF", "Sent a voice note" or "Sent a file".
- A thumbnail on the right for a picture or GIF, or for a shared X post (its first media, else its author's picture, from `/api/x/post`).

| Field | Type | From log.db |
| --- | --- | --- |
| `type` | `"chatMessage"` | |
| `platform` | `Platform` | `chats.platform` |
| `id` | `string` | `messages.messageKey` |
| `account` | `string` | `chats.account` |
| `chatKind` | `"group" \| "dm" \| "channel"` | `chats.kind` |
| `at` | `string \| null` | `messages.sentAt` |
| `sender` | `{ name, pictureUrl, isYou }` | `identities` / `people` by `senderUserId`, `identityProfiles.avatarHash`, `messages.fromOwner` |
| `where` | `string \| null` | `chats.name`, else `memberships` (by `roomId` = `chatId`) without you and the sender |
| `text` | `string` | `messages.text` |
| `sent` | `"text" \| "post" \| "picture" \| "video" \| "gif" \| "voiceNote" \| "file"` | the text, else the first `attachments.kind` |
| `postId` | `string \| null` | the post ID when the text is only an X post link |
| `thumbnailUrl` | `string \| null` | the first image or GIF attachment's `url` |

## Dragging

Every card on the map can be dragged: the platform cards, the like cards and the chat cards ([drag.ts](../drag.ts)). It starts after 5px of movement, so a click still clicks. The card follows the pointer with pointer capture and tilts up to 7° with its sideways speed. Past the window's edges it pulls back like a rubber band. On release it springs back into its place (stiffness 170, damping 19). Text can't be selected while dragging, and a link under the pointer doesn't open after a drag. The glass shape follows the card, tilt included. Dragging doesn't start on buttons or on a media carousel, which scrolls instead.

## What X notifications store

To draw these cards, each stored X notification row now keeps three more fields:

| Field | What it is | Set by |
| --- | --- | --- |
| `verified` | whether the person has the blue tick | `vendor/twikit/twikit/notification.py` `_user_brief` |
| `postMedia` | the liked post's media | `_tweet_brief` → `python/twitterApi/notifications.py` `rows_of` |
| `postReplyTo` | the post the liked post replied to | `rows_of` |

The notifications request now also asks X for `include_entities`, `include_ext_is_blue_verified` and `tweet_mode=extended`, so the response carries them. Rows stored before this change don't have the new fields until the next notifications sync rewrites them. Each sync refreshes the rows on the newest page.

## Adding a card type

1. Add its type to `MapCard` in [types.ts](types.ts).
2. Build it from log.db in [server.ts](server.ts), and serve it from the `cardsApi` plugin in [vite.config.ts](../vite.config.ts).
3. Add a loader for the platform and a `case` in `renderCard` in [index.ts](index.ts).
4. Write its renderer and CSS next to the others, in Satoshi, and document it here.

Card examples in this file use no real people's names (rule 178).
