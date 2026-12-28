---
title: "Telegram"
---

# Telegram

What `log new platform telegram` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

## The account's session

### REQ-TELEGRAM-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, TELEGRAM, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-TELEGRAM-02: The engine runs the account through the shared platform kit

Every Telegram call goes through `python/telegramApi/engine.py` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-TELEGRAM-03: Telegram's own answer is what gets recorded

`log telegram session check` sends nothing, and writes Telegram's own answer to the account's sessionState. Refreshed cookies for .telegram.org are merged back into the row.

Checked by: code and SubQ

## Wiring

### REQ-TELEGRAM-04: The platform is wired into the CLI and the direct-API routes

telegram is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ

## Signing in

### REQ-TELEGRAM-05: Signing in is a live, approved step

`log telegram session signIn` sends only the step its flags name: `--phone` sends the code, `--code` signs in with it and `--password` finishes 2FA. It refuses without `--apply --approvedBy <who>` (rule 8), because signing in acts on Telegram, and the MTProto session it saves stays in the account's private state folder.

Checked by: code and SubQ

## Reusing the saved web session

### REQ-TELEGRAM-06: The account's own saved web session can be imported, and is checked by connecting

`log telegram session import --account <a> [--from <session.json>]` reads Telegram Web A's localStorage `account1` from the account's saved storage origins (or the file's authKey and dcId), writes the 256-byte MTProto key for its data centre into the engine's own session, and asks Telegram who it is with that key: it reports success only when Telegram accepts it. `log telegram session info --account <a>` reports the data centre and key id the engine holds, never the key. The values go from the account store to the engine's private session file; no tool returns them and they never enter the agent's context.

Checked by: code

## Chats, groups and Telegram Web A's methods

### REQ-TELEGRAM-07: The engine speaks Telegram Web A's schema

`python/telegramApi/schema.py` merges Telegram Web A's `vendor/telegramWebA/api.tl` (layer 234) with the MTProto service types of `vendor/telegramClient/TelegramSchema.tl` into one schema file in the engine's state folder, and the vendored client encodes and decodes with it. Every action below runs through `python/telegramApi/engine.py` on the shared platform kit, so each call passes the account's governor; a write needs `live` and `approvedBy` there too.

Checked by: code

### REQ-TELEGRAM-08: Chats and reading a chat send nothing

`log telegram chats` lists the account's chats newest first with `messages.getDialogs`, and `log telegram read --chat <id|@username|title>` reads one chat with `messages.getHistory`, storing what it read in the private inbox store. A title matches one chat or refuses with the candidates (rule 79).

Checked by: code

### REQ-TELEGRAM-09: Leaving a group is live, approved and confirmed by Telegram

`log telegram group leave` is a dry run unless `--live --approvedBy <who>` (rule 8). Live, it sends `channels.leaveChannel` for a supergroup or channel or `messages.deleteChatUser` with `inputUserSelf` for a basic group, then reads the chat back with `channels.getChannels` or `messages.getChats`, and reports success only when Telegram lists the account as left. The request, Telegram's answer and the read-back are written to the account's private state folder (`runs/`), never to git. `group join` sends `channels.joinChannel` or `messages.importChatInvite` under the same gate.

Checked by: code

### REQ-TELEGRAM-10: Every Web A method is mapped and callable through the governor

`log telegram api methods` lists every function in Web A's schema with its id and what runs it: the log command built on it (`TELEGRAM_ACTIONS`), `api call` for a read (get…, search…, check…, resolve…), or `api call --live` for one that acts. `api call` sends one method through the account's session and governor; a method that acts needs `--live --approvedBy`, and methods that touch the account itself or delete for good (`WRITE_REFUSED`) are refused.

Checked by: code

## Taking messages in live

### REQ-TELEGRAM-11: One live watcher per account, with catch-up

`log telegram watch` is the account's one owner of its MTProto connection through `ownOrAttach` (rule 105): a second watch attaches. The engine's `watch` action keeps the connection open, pings it and turns each pushed update into a `message` event. Telegram is in `WATCHER_PLATFORMS` and `WATCH_COMMANDS`, so the inbox hook keeps it running. After a drop or restart `telegramCatchUp` asks for `updates.getDifference` from the saved `pts` and `date` and reads each channel past its saved message id (rule 123).

Checked by: code

### REQ-TELEGRAM-12: Telegram's messages are catalogued and land in the shared tables

`message`, `ownMessage`, `watching`, `open` and `closed` are in `KNOWN_TYPES.telegram` and named in `docs/platforms/telegram/events`. The Telegram extender gives each chat its kind from its id (`user:` a DM, `chat:` a group, `channel:` a group or a channel) and its title, so the messages land in `chats` and `messages`.

Checked by: code

### REQ-TELEGRAM-13: DMs and mentions reach the inbox; the owner's @log reaches a session

The owner's own messages are stored live in every chat, so the shared @log scan, which reads only the owner's own messages, routes them like every other platform's. A DM from a person, or a group message Telegram flags `mentioned` (a mention or a reply), always goes to the inbox through `addPending` (box `dm` or `mention`), whoever it is from and however long since the owner wrote there (`alwaysTaken`). In chats the owner wrote in during the last 14 days (`ownerActiveIn`), `pushBoxOf` also pushes a bot's DM, a message that names the owner without the @ (box `mention`) and every message in a group of at most `SMALL_GROUP_MEMBERS` (box `group`); the rest there is kept with source `backfill` and wakes nobody. Everywhere else it is not stored. Telegram often leaves a group's size out, so log keeps the last size it saw for each group (`recordSizes`, `withSavedSize`), reads the chat list before it catches up, and asks Telegram once for the size of a group the owner writes in that has none saved (`sizesWanted`). Only a group whose size is still unknown after that counts as big, and Telegram's own service chat (sign-in codes) is never taken unless the owner wrote there.

The account's label in log need not be its Telegram name: on `open` the watcher records the username and name Telegram gives for the account (`rememberOwner`), and `ownerNamesFor` reads them back, so a mention is recognised by the real username.

Checked by: code

### REQ-TELEGRAM-14: Sending goes through the claim, the governor and the voice gate

`log telegram send` is a dry run unless `--live --approvedBy`. Live, it waits for the account to catch up, passes the voice gate, claims the chat, and sends one message per line with `messages.sendMessage` (rule 90), holding the rest when they write meanwhile. `--overGate`, only when the owner said to send that exact message over the gate, skips the voice gate's read and nothing else: the AI artifact check, the sameness check, the claim and the governor stay (REQ-VOICE-14). `--followUp`, only when the owner asked for a message on top of one just sent, passes the already-answered check; the voice gate still runs.

Checked by: code

### REQ-TELEGRAM-15: Reading answers from log.db when the watcher is live

`log telegram read` answers from log.db through `readSourceFor` when the watcher is live, caught up and the chat was read once before (rule 160); otherwise it reads Telegram and marks the chat backfilled.

Checked by: code

## Pictures on the cards

### REQ-TELEGRAM-16: A sent picture is drawn live and never saved

A photo, or the still of a video, sticker or file, is fetched from Telegram only when a card draws it. `livePicture` in `src/media/livePicture/client.ts` gathers the pictures a card asks for into one governed read (the engine's `pictures` action, at most 12 pictures), and keeps them in memory for up to 30 minutes and 16 MB. Nothing is written to disk or log.db, apart from the file's name and type on new messages. A refusal, a rate limit or a dead session stops picture reads for that account until log's server starts again. When no picture comes back, the card says what was sent in plain words ("Sent a picture"), never Telegram's own type name.

Discord, Instagram and X pictures go the same way: see REQ-DESKTOP-09 in [desktop.md](desktop.md). A profile picture log has none of is fetched the same way by the engine's `faces` action and is kept: see REQ-DESKTOP-06.

Checked by: code

## Related

- Up: [All specs](README.md)
- [Telegram platform](../platforms/telegram/README.md) · [Telegram guide](../guides/telegram.md)
