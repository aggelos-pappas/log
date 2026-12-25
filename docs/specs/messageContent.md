# What a message holds

One schema says what a message can hold on every platform. Every card draws from it: the map's, the ones in an AI chat and the desktop app's.

```
Discord ─┐
Telegram ┤                        saved with the message
X ───────┤  python/platformKit/     (events.payload.content)      src/media/content        map/app/elements
Instagram┼──  content/    ──────▶  typed parts  ─────────▶  contentOf  ───────▶  drawSent
Slack ───┤                              ▲
Gmail ───┘        older message ── /api/contents asks the platform once, kept in memory
```

## Requirements

### REQ-MEDIA-CONTENT-01: One schema names every kind

`CONTENT_SCHEMA` in `src/media/content/types.ts` lists the kinds and the fields each may carry: picture, gif, video, sticker, voiceNote, audio, file, post, link, forward, poll, checklist, place, contact, call, event, reaction, payment, unreadable and unknown. `readPart` drops any field a kind doesn't list and any kind the schema doesn't name becomes `unknown`.

Checked by: code

### REQ-MEDIA-CONTENT-02: Each platform's message is read into the schema once

`python/platformKit/content/` has one reader for each platform. Its answer is saved with the message, in the event's payload, by every path that saves one: the live watch, a read and a catch-up. log.db's tables don't change.

Checked by: code

### REQ-MEDIA-CONTENT-03: An older message is completed when a card draws it

A message saved before this is read from its text and its `attachments` rows. When those only say that something was sent, the message is `thin`: the card asks `/api/contents`, `liveContent` reads it from the platform through the account's one session and governor, and the answer is held in memory for 30 minutes. Nothing is asked after a refusal, until log's server starts again.

Checked by: code

### REQ-MEDIA-CONTENT-04: Every kind is drawn inside the card

Each kind has its own element in its own folder under `src/memory/map/app/elements/`, listed in `ELEMENTS`. `drawSent` puts them inside the message, and every card draws a message through it: the map's, the ones in a chat and the desktop app's. Several pictures share one grid. A link shows its preview, and is drawn once even when the platform sent a preview of its own. A voice note shows its length and its words, and plays when log has the sound file. Where a card has one line of room, `lineOf` gives each element's icon, or its picture, with a few words, and `contentWords` says the same thing in words alone.

X's public address for posts gives no pictures while it refuses log, so a shared X post shows its words, author and day.

Checked by: code

### REQ-MEDIA-CONTENT-05: A group chat looks like one

`roomOf` in `src/memory/map/app/cards/roomServer.ts` calls a chat a group when it has two or more other people, or the platform says so and it isn't just one other person. A group card shows up to three faces, the group's name and "Group chat" with the number of people when log knows it. Each line keeps its sender's name. A server's channel shows the server and the channel.

Checked by: code

### REQ-MEDIA-CONTENT-06: A phone call shows inside the message on every platform

`python/platformKit/content/calls.py` reads the calls of Discord, Telegram, Instagram, Slack (huddles) and X into one `call` part: voice, video or huddle, whether it started, ended, was missed or was declined, and how long it lasted. Gmail has no calls. The call element draws it with a phone or a camera, red when it was missed or declined. A call saved as a sentence before this, such as Discord's "Started a call.", is read as a call too.

X's library hands a call over as an unknown message, so `told_apart` in `vendor/twikit/twikit/xchat.py` opens it with the conversation key log already holds. The same place tells read markers and other silent entries from messages, so they are never saved as one.

Checked by: code

### REQ-MEDIA-CONTENT-07: Every platform lists its message types, and the check holds it to them

`src/<platform>/messages.yaml` names every type of message the platform has, each with a made-up example and the exact parts log reads it as ([format](../platforms/messagesYaml.md)). `check:messageTypes` runs on every commit that touches code. It fails when:

- a platform has no file;
- log reads a platform's messages but the file says it doesn't, or the platform has no reader, or its engine never calls it;
- a type in one of the platform's own lists in this repo is missing from the file;
- the reader's answer for an example isn't the one written down;
- a type is read as a kind, or with a field, that `CONTENT_SCHEMA` doesn't have.

`log new platform` writes the file, and `platformSchema` shows it. Facebook's file says only words are read; TikTok, Reddit and Fiverr have a reader and a call order but no live reading yet (REQ-MEDIA-CONTENT-09); YouTube has no private messages. LinkedIn's messages are saved in log.db when its inbox or a conversation is read, and when log sends one.

Checked by: code

### REQ-MEDIA-CONTENT-08: X's group changes and in-app cards are shown for what they are

`changed_message` in `vendor/twikit/twikit/xchat.py` turns a join, a leave, a rename, a new picture or a changed setting into an `event` with the people's names. It is saved without an alert, isn't anyone's last word and doesn't make a chat unread. A card that opens inside X carries X's own link to it, read from the message by `app_cards_in`. When there's no web link, the card says only X can open it. log doesn't open these links.

Checked by: code

### REQ-MEDIA-CONTENT-09: A platform's calls are written down in the site's own order before log connects

Fiverr, TikTok, Reddit and Facebook each have a reader in `python/platformKit/content/` (`fiverr`, `tiktok`, `reddit`, `facebook`) and an `order` in their `messages.yaml`: every call that reads messages, in the order the platform's own site makes them, with where that was read ([format](../platforms/messagesYaml.md#the-order)). `check:messageTypes` fails when types are listed before log reads the platform without an `order`, when an order opens the live connection more or less than once, or when a live step comes before it is opened.

Nothing calls these four readers yet, so no message from these platforms reaches a card through them. Facebook still shows only the words of Marketplace chats. Each needs one more recording from a signed-in account, and its `why` says which.

Checked by: code

Related: [message types per platform](../platforms/messagesYaml.md), [the specs index](README.md), [the desktop app](desktop.md), [Telegram](telegram.md), [the media describer](mediaDescriber.md)
