# Map cards

Cards are what the map shows when you click a platform. Each card type has one definition in [types.ts](types.ts), one loader on the dev server in [server.ts](server.ts), and one renderer in the browser. [index.ts](index.ts) wires them together.

```
click a platform card  →  loadCards(platform)  →  GET /api/cards/<platform>  →  server.ts reads log.db
                       ←  renderCard(card)     ←  { cards, source }          ←
```

Every card is laid out in the card grid, which has no visible frame of its own. Each rendered card gets its own liquid glass shape behind it, so it looks like the platform cards. Click the empty space around the cards, or press Escape, to go back to the platforms.

## Where the data comes from

The cards read log's private store only. The dev server opens the workspace `log.db` (`~/.logCli/log.db` by default) through log's own readers. It never calls a platform, except while a card draws: to fetch a sent picture or an older message's details, which are never saved (`/api/media`, `/api/contents`, [REQ-DESKTOP-09](../../../../../docs/specs/desktop.md)), or a profile picture log has none of, which it keeps (`/api/face`, [REQ-DESKTOP-06](../../../../../docs/specs/desktop.md)). Both go through the account's own session and governor. Because log.db is opened with `bun:sqlite`, the dev server runs under Bun (`bun --bun vite`).

| Platform | Store | Reader |
| --- | --- | --- |
| X (`twitter`) | `engineState`, store `xNotifications` | `readNotificationStore` + `queryNotifications` in `src/twitter/notification/feed/client.ts` |
| Any platform | `chats`, `messages`, `memberships`, `identities`, `identityProfiles`, `attachments`, `accounts` | `groupChatCards` in [chatServer.ts](chatServer.ts) |

## Card types

All three X like cards share one shape, `TwitterLikeCard`. The server picks the type from the data, and one renderer ([twitterLike.ts](twitterLike.ts)) draws all three in Satoshi. Every profile picture has a white ring.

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

The embed is drawn by the map, not by X's iframe, so it uses the card's own look. `/api/x/post?id=<id>` answers it:

1. From log.db first ([storedPosts.ts](storedPosts.ts)): the X notification rows and the stored threads hold most posts that matter here, with their words, author and pictures. Like and reply counts are not stored, so they are left out.
2. Only when log has no copy, it asks the public address X's own embed uses ([xPostServer.ts](xPostServer.ts)), with no account and no cookies. On 2026-12-23 X answered 403 to every post asked. After one 401, 403 or 429 the server stops asking that address until it is restarted.
3. Then it asks X's public oEmbed address (`publish.twitter.com/oembed`), which gives the words, the author and the day, but no pictures or counts. The author's picture comes from log.db when log knows them. After a 401 or 429 it rests for ten minutes.

A chat's card (`talk`) shows every link of a message inside its bubble, up to four: the X post, or the page's picture, title and description ([elements/link](../elements/link/index.ts)). A line that is only a link shows the preview alone, and a link the platform already sent a preview for is drawn once (`planOf` in [plan.ts](../elements/plan.ts)). The server starts reading a card's links as soon as the card is asked for ([warmServer.ts](warmServer.ts)), and a shimmering placeholder holds the preview's place until it lands ([wait.ts](../elements/wait.ts)). A link with no preview stays a pressable row. Faces and photos shimmer the same way ([pictureSlot.ts](pictureSlot.ts)).

A page is read by [threadOpenGraph.ts](../../helpers/threadOpenGraph.ts), six at a time: its `og:` tags, else its `<title>` and description. YouTube links go through YouTube's oEmbed address. Sharing parameters (`utm_*`, `usp`, `si`) are dropped, and any other link with a query is not opened, since it may carry a token. A page that needs a sign-in, such as a private repository, has no preview.

Embeds are fetched before a card is drawn ([gather.ts](../elements/gather.ts)), for up to 1.5 seconds. A chat waits only 0.25 seconds: it is drawn with its words, and a post or link that comes later is put in place on the card (`lateLinks`). There are no grey loading bars. What is refused keeps its plain words.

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

Up to four media items show as X lays them out: one full width, two side by side, three with the first tall, or a 2×2 grid. Videos and GIFs get a play mark. If there is no copy of the post, the card keeps its text line.

The X view loads the newest 24 cards across all three types. The grid scrolls when they don't fit, and the glass follows it.

### What was sent

Every card draws a message through one piece, `drawSent` in [elements](../elements/README.md), from the `CardSent` in [sentTypes.ts](sentTypes.ts): the words, and the typed parts of [`CONTENT_SCHEMA`](../../../../media/content/types.ts). The schema is described in [REQ-MEDIA-CONTENT-01](../../../../../docs/specs/messageContent.md). Each kind has its own element there, so a new kind doesn't compile until it has one.

A message log stored before it kept these details is marked `thin`. Its card asks `/api/contents` once it is drawn, and swaps the real thing in.

### A group chat

`roomOf` in [roomServer.ts](roomServer.ts) decides whether a chat is a group or a channel. The card then shows up to three faces together, the group's name (or "A, B and N others"), and a line with a people icon: "Group chat · 15 people" ([groupFace.ts](groupFace.ts)). A chat with one other person is never drawn as a group.

### `chatMessage`

The newest message in a chat, laid out like an iOS notification. It works for any platform: `platform` comes with the card, and the badge, colour and logo follow it. Group chats come first. Every platform's view lists its 24 group chats with the newest messages. The X view mixes them in with the like cards, newest first.

- A round picture of the sender on the left, from their stored profile picture (`identityProfiles.avatarHash`, served at `/api/avatar/<hash>`), or up to two initials on a colour picked from their name when there is none (`wearFace` in [wearFace.ts](wearFace.ts), shared with the notification cards and the desktop app). The platform's badge sits in its bottom-right corner: a small rounded square in the platform's colour with its white logo, from [platformBrands.ts](../platformBrands.ts).
- The sender's name in bold, or "You" when you sent it, with its age on the right ("57m ago", "3h ago", "2d ago", then "Nov 29").
- Where it was said: the group's name, or "You, A and N others" built from the group's members.
- The message's text, and everything sent with it, drawn by `drawSent`.

| Field | Type | From log.db |
| --- | --- | --- |
| `type` | `"chatMessage"` | |
| `platform` | `Platform` | `chats.platform` |
| `id` | `string` | `messages.messageKey` |
| `account` | `string` | `chats.account` |
| `room` | `CardRoom \| null` | `roomOf`: `chats`, `memberships`, who wrote, and Telegram's own member count |
| `at` | `string \| null` | `messages.sentAt` |
| `sender` | `{ name, pictureUrl, isYou }` | `identities` / `people` by `senderUserId`, `identityProfiles.avatarHash`, `messages.fromOwner` |
| `where` | `string \| null` | `chats.name`, else `memberships` (by `roomId` = `chatId`) without you and the sender |
| `key`, `text`, `parts`, `thin` | `CardSent` | `contentOf`: the newest event's `payload.content`, else read from the text and `attachments` |

## Dragging

Every card can be dragged ([drag.ts](../drag.ts)). It starts after 5px of movement, so a click still clicks. The point you grabbed stays under the pointer, and the card tilts with its sideways speed. On release it springs back into its place. Dragging doesn't start on buttons or on a media carousel, which scrolls instead.

The glass, the words and the click light move as one piece. Nothing is painted over a card while it is held: the glass only has a faint blue shadow. The hover profile opens after the pointer rests on a name for 240 ms, never while the mouse is down.

## The look

Every part of a card (a quote, a message, a fact, a line about the person) sits in its own small white card: white from 58% at the top to 34% at the bottom, with a 1px edge that fades from white to clear. The glass engine draws no rim of its own at rest, because it would lay an even white outline over that edge.

[look/index.ts](../look/index.ts) holds every colour, for light and dark, as CSS variables. Profile pictures have a 2px white ring and carry the platform's logo as a badge. The click light is drawn behind the glass ([lightPlane.ts](../look/lightPlane.ts)), so the glass bends it.

## Notification cards

[notificationCard.ts](../screens/notificationCard.ts) draws one card for each kind of notification, with a second card holding what log knows about the person. What each field means and where it is stored: [the notifications plan](../../../../../plans/inbox/notifications.md).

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
