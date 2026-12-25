# Telegram events

What `log telegram watch`, its catch-up and `log telegram read` and `send` keep in log.db for a Telegram account, from which Telegram update, and where each one lands. The names are the event types in `KNOWN_TYPES.telegram` (`src/inbox/store/types.ts`), so none of them shows as "Not recognised yet" on the Events page.

## The event types

| Event type | From Telegram | What log does with it |
|---|---|---|
| `message` | `updateNewMessage`, `updateNewChannelMessage`, `updateShortMessage`, `updateShortChatMessage`, and the same messages inside `updates` or `updatesCombined`; `new_messages` in `updates.difference` and `updates.differenceSlice` on catch-up; `messages.getHistory` on a read | A message from someone else. A person's DM, or a group message Telegram flags `mentioned` (it names the account or replies to it), always goes to the inbox (`box` `dm` or `mention`). So do messages that name the owner without the @, and every message in a group of at most 50 members (`box` `group`), where he wrote in the last 14 days. Other messages there are kept in log.db with source `backfill`, so they don't wake a session. |
| `ownMessage` | The same updates with `out` set, and what `log telegram send` sent | A message the account sent, by the owner in the app or by log. Kept with source `live`, so the @log scan (`src/inbox/mention`) finds an @log the owner writes in Telegram. |
| `watching` | log | The watcher started for the account. |
| `open` | `updates.getState` once the connection is up, and again after `updatesTooLong` | The connection is live. It carries the common `pts` and `date`, and the account's own id, username and name, which log keeps so it knows when someone names the owner. It starts the catch-up of any gap. |
| `closed` | the connection dropping, or `updatesTooLong` | The connection is down: a gap opens from the last event, and is caught up once it opens again. |

Other updates (typing, read receipts, edits, reactions, user status) aren't kept yet.

## Which chats

The owner's own messages are kept in every chat, so an @log he writes anywhere reaches a session. A person's DM and a mention of him are taken in from any chat. Other messages are taken in only in the chats he has written in during the last 14 days (`ownerActiveIn`, `ACTIVE_DAYS` in `src/telegram/inbox/live`); in every other chat they are left alone, not stored and not pushed. Telegram's own service chat, which carries sign-in codes, and bots count as other messages.

## Where they land

Every `message` and `ownMessage` goes through `appendEvent` into the shared `events`, `chats` and `messages` tables, through the Telegram extender in `src/storage/platform/helpers/extenders.ts`:

- a chat id is `user:<id>` (kind `dm`), `chat:<id>` (a basic group, kind `group`) or `channel:<id>` (a supergroup, kind `group`, or a broadcast channel, kind `channel`);
- the chat's name is its Telegram title (`chatName`), and a sender's id is `user:<id>` (or `channel:<id>` for a post sent as a channel);
- the message's own Telegram id is its `platformMessageId`, so a message read twice is kept once.

So `search`, `waiting`, `saidBy` and the Relate graph see Telegram like every other platform, and "who mentioned me on Telegram" is the messages with box `mention`.

## Positions and catch-up

The watcher keeps two kinds of position in log.db's `positions` table (`src/telegram/inbox/live`):

- scope `''`: the common message box's `{ pts, date }`, from each message that carries a `pts` (DMs and basic groups), or from `open` when nothing was saved yet;
- scope `channel:<id>`: the newest message id seen in that supergroup or channel;
- scope `members:<chat id>`: the group's last known size. Telegram often leaves the size out, and log uses it to tell a small group, whose messages reach you, from a big one.

After a drop or a restart, the catch-up (`telegramCatchUp`) asks Telegram for `updates.getDifference` from the saved `pts` and `date`, following `updates.differenceSlice` until it is done, then reads each channel whose newest message is past its saved id with `messages.getHistory` (`min_id`). `updates.differenceTooLong` is reported, and the channel reads still run.

## Related

- Up: [Telegram platform](../README.md)
- [Event types](../../../eventTypes.md) · [Telegram spec](../../../specs/telegram.md)
