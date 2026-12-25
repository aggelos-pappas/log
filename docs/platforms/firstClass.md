# First-class platforms

X is the platform log does everything for. This page lists what every other platform still lacks, what you notice because of it, and how to close it.

Written by `bun run docs:build` from `src/platformKit/firstClass`. `bun run check:firstClass` measures each platform's code on every commit and push. It fails when a piece is absent and not listed here, or listed here and already built. Not edited by hand.

## Every platform at a glance

| Piece | X | Facebook | Reddit | Discord | LinkedIn | Slack | Instagram | TikTok | YouTube | Fiverr | Telegram | Gmail |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Session check | yes | **no** | yes | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| Live alerts | yes | **no** | **no** | yes | **no** | yes | yes | **no** | **no** | **no** | yes | yes |
| Known events | yes | **no** | **no** | yes | **no** | yes | yes | **no** | **no** | **no** | yes | yes |
| Catch-up after a gap | yes | **no** | **no** | yes | **no** | yes | yes | **no** | **no** | **no** | yes | yes |
| Likes, comments, reactions and follows | yes | **no** | **no** | **no** | **no** | **no** | **no** | **no** | **no** | **no** | **no** | n/a |
| Listing chats | yes | yes | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| Reading a chat | yes | yes | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| The shared watch tool | yes | **no** | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| Sending a message | yes | **no** | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| Reacting | yes | **no** | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | **no** | **no** |
| Voice notes | yes | **no** | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | **no** | n/a |
| Reading from log's own store | yes | **no** | **no** | yes | **no** | **no** | **no** | **no** | n/a | **no** | yes | yes |
| One session per chat | yes | **no** | yes | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| Up to date before sending | yes | **no** | **no** | yes | **no** | yes | yes | **no** | n/a | **no** | yes | yes |
| A use case | yes | yes | yes | yes | yes | yes | yes | yes | yes | **no** | yes | yes |

**no** is a gap to close. n/a means the platform has no such thing.

## What each platform lacks

### Facebook

| Gap | What you notice | Why |
| --- | --- | --- |
| Session check | nobody knows the account was signed out until something fails | its sign-in is checked by `log facebook preflight` and `check`, through its browser, not by a session command |
| Live alerts | new messages are never told to you; you only find them by asking | `log facebook watch` reads groups in rounds; Messenger is only read when asked |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | not built yet |
| The shared watch tool | an app connected to log can't listen here, even if log itself does | there is no live watch yet |
| Sending a message | an agent can't answer anyone here | not built yet |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | not built yet |
| One session per chat | two sessions can answer the same person twice | not built yet |
| Up to date before sending | an answer can go out before their newest message is read | there is no live watch yet |

### Reddit

| Gap | What you notice | Why |
| --- | --- | --- |
| Live alerts | new messages are never told to you; you only find them by asking | not built yet |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | not built yet |
| Listing chats | the shared chat list leaves this platform out | Reddit posts and comments are built, its chat is not |
| Reading a chat | an agent can't read a conversation here | Reddit posts and comments are built, its chat is not |
| The shared watch tool | an app connected to log can't listen here, even if log itself does | there is no live watch yet |
| Sending a message | an agent can't answer anyone here | `log reddit reply` answers posts and comments; chat is not built |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | not built yet |
| Up to date before sending | an answer can go out before their newest message is read | there is no live watch yet |

### Discord

| Gap | What you notice | Why |
| --- | --- | --- |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | reactions and friend requests are not taken in; mentions and replies already reach you as messages |

### LinkedIn

| Gap | What you notice | Why |
| --- | --- | --- |
| Live alerts | new messages are never told to you; you only find them by asking | not built yet |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | not built yet |
| Listing chats | the shared chat list leaves this platform out | `log linkedin inbox` lists them, but the shared tools don't know it yet |
| Reading a chat | an agent can't read a conversation here | `log linkedin messages` reads them, but the shared tools don't know it yet |
| The shared watch tool | an app connected to log can't listen here, even if log itself does | there is no live watch yet |
| Sending a message | an agent can't answer anyone here | `log linkedin message` sends one, but the shared tools don't know it yet |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | not built yet |
| One session per chat | two sessions can answer the same person twice | `log linkedin message` sends without taking the chat first |
| Up to date before sending | an answer can go out before their newest message is read | there is no live watch yet |

### Slack

| Gap | What you notice | Why |
| --- | --- | --- |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | reactions are not taken in; mentions already reach you as messages |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | `log slack read` always asks Slack, though its messages are already in log.db |

### Instagram

| Gap | What you notice | Why |
| --- | --- | --- |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | likes, comments and follows are not taken in |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | `log instagram dms` always asks Instagram, though its messages are already in log.db |

### TikTok

| Gap | What you notice | Why |
| --- | --- | --- |
| Live alerts | new messages are never told to you; you only find them by asking | posting and video stats are built, messages and comments are not |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | not built yet |
| Listing chats | the shared chat list leaves this platform out | not built yet |
| Reading a chat | an agent can't read a conversation here | not built yet |
| The shared watch tool | an app connected to log can't listen here, even if log itself does | there is no live watch yet |
| Sending a message | an agent can't answer anyone here | not built yet |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | not built yet |
| One session per chat | two sessions can answer the same person twice | not built yet |
| Up to date before sending | an answer can go out before their newest message is read | there is no live watch yet |

### YouTube

| Gap | What you notice | Why |
| --- | --- | --- |
| Live alerts | new messages are never told to you; you only find them by asking | posting is built, comments are not read |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | comments and subscribers are not taken in |
| Listing chats | nothing: the platform has no such thing | YouTube has no private messages |
| Reading a chat | nothing: the platform has no such thing | YouTube has no private messages |
| The shared watch tool | nothing: the platform has no such thing | YouTube has no private messages |
| Sending a message | nothing: the platform has no such thing | YouTube has no private messages |
| Reacting | nothing: the platform has no such thing | YouTube has no private messages |
| Voice notes | nothing: the platform has no such thing | YouTube has no private messages |
| Reading from log's own store | nothing: the platform has no such thing | YouTube has no private messages |
| One session per chat | nothing: the platform has no such thing | YouTube has no private messages |
| Up to date before sending | nothing: the platform has no such thing | YouTube has no private messages |

### Fiverr

| Gap | What you notice | Why |
| --- | --- | --- |
| Live alerts | new messages are never told to you; you only find them by asking | only the session check is built |
| Known events | what arrives shows as "Not recognised yet" | there is no live watch yet |
| Catch-up after a gap | messages sent while log was off are lost | there is no live watch yet |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | not built yet |
| Listing chats | the shared chat list leaves this platform out | not built yet |
| Reading a chat | an agent can't read a conversation here | not built yet |
| The shared watch tool | an app connected to log can't listen here, even if log itself does | there is no live watch yet |
| Sending a message | an agent can't answer anyone here | not built yet |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |
| Reading from log's own store | every read asks the platform again, which is slower and uses up the daily limit | not built yet |
| One session per chat | two sessions can answer the same person twice | not built yet |
| Up to date before sending | an answer can go out before their newest message is read | there is no live watch yet |
| A use case | an agent has no steps to follow for this platform | not built yet |

### Telegram

| Gap | What you notice | Why |
| --- | --- | --- |
| Likes, comments, reactions and follows | likes, comments, reactions and follows are never told to you | reactions are not taken in; mentions and replies already reach you as messages |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | your voice notes can't be sent here | not built yet |

### Gmail

| Gap | What you notice | Why |
| --- | --- | --- |
| Likes, comments, reactions and follows | nothing: the platform has no such thing | email has no likes, follows or mentions; every email is a message |
| Reacting | an agent can't react to a message here | not built yet |
| Voice notes | nothing: the platform has no such thing | Gmail has no voice notes; a recording can go as a file |

## Closing a gap

These are the steps for a new platform too: `log new platform <name>` lists every piece below as a gap from its first commit. Once a piece is built, take it out of `FIRST_CLASS_GAPS` (`src/platformKit/firstClass/helpers/gaps.ts`).

1. **Session check** (`session`). Fill in `ping` in the engine so it answers `loginState` from the platform itself.
2. **Live alerts** (`liveWatch`). Add the engine's `watch` action. With a push connection, stream it. Without one, use `python/platformKit/pollWatch.py`, which counts each request in the governor. Make the command with `platformWatchCommand` (`src/cli/platformWatch`), then add the platform to `WATCHER_PLATFORMS`, `WATCH_COMMANDS`, `WATCHER_CODE`, `REPLY_STEPS` and `CONTEXTS`; the compiler names each table still without it.
3. **Known events** (`eventTypes`). List what the watch emits in `KNOWN_TYPES` (`src/inbox/store/types.ts`), and give each new name words in `EVENT_TYPES`.
4. **Catch-up after a gap** (`catchUp`). Save a position with each message, and add the engine's `catchUp` action that reads from it. `platformWatchCommand` calls it after every gap.
5. **Likes, comments, reactions and follows** (`activity`). Emit each one as a `notification` event from the watch.
6. **Listing chats** (`chatsList`). Add the list command and its row under chats list in `CAPABILITIES`.
7. **Reading a chat** (`messagesRead`). Add the read command and its row under messages read in `CAPABILITIES`, then list every type of message the platform has in `src/<platform>/messages.yaml` and read each one in `python/platformKit/content`; `check:messageTypes` fails until every type is there.
8. **The shared watch tool** (`messagesWatch`). Add the watch command's row under messages watch in `CAPABILITIES`.
9. **Sending a message** (`messagesSend`). Add the send command, a dry run without `--live --approvedBy`, and its row under messages send in `CAPABILITIES`.
10. **Reacting** (`messagesReact`). Add the react command and its row under messages react in `CAPABILITIES`.
11. **Voice notes** (`voiceNotesSend`). Add the voice command and its row under voice notes send in `CAPABILITIES`.
12. **Reading from log's own store** (`readFromDb`). Ask `readSourceFor` before the platform, and call `markBackfilled` after a full read.
13. **One session per chat** (`claimOnSend`). Take the chat with `guardSend` before the send, and check it before each part.
14. **Up to date before sending** (`catchUpBeforeSend`). Call `waitCaughtUp` first in the send's gate.
15. **A use case** (`plays`). Write the first workflow in `docs/useCases/<platform>/`.

## Related

- [First-class spec](../specs/firstClass.md) · [Platform scaffold spec](../specs/platformScaffold.md) · [Event types](../eventTypes.md)
