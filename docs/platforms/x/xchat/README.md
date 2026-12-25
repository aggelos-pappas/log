---
title: "X Chat (encrypted DMs) API, read from X's own web client"
tags: [x, twitter, xchat, dms, encryption, log-cli]
status: active
created: 2026-10-26
---

# X Chat: how the encrypted inbox works, from X's web client (2026-10-26)

Why: `log twitter dms` (twikit, X's older `dm/inbox_initial_state`) never shows replies sent through X's newer encrypted Chat. @<name:2> replied to a treg DM and the old read showed only our message.

## Where the code is

- The logged-in x.com page (`/i/chat`) loads `responsive-web/client-web/main.*.js`, which embeds the Chat app from `__META_DATA__.xchatEmbedBuild` = `https://abs.twimg.com/x-web/xchat/embed/<build>/`, manifest `https://chat.x.com/embed-v1.json` (module federation, Vite).
- The engine is `assets/dm-core-*.js` (11.5 MB): Kotlin Multiplatform compiled to JS (Ktor, Apollo Kotlin 5.2.0, SQLDelight in a `sqlite.worker`). Same core as the mobile apps.
- `assets/juicebox-sdk-*.js` + `juicebox-sdk_bg-*.wasm`: Juicebox (PIN-protected key backup), with `Client.recover`, `RecoverError(guesses_remaining)`.
- Juicebox realms pinned in dm-core: `https://realm-a.x.com/`, `https://realm-b.x.com/`, `https://d1muhwhmpsz4u8.cloudfront.net/`, plus 5 realm public keys.

## The API

- GraphQL at `https://api.x.com/graphql/<operationId>/<operationName>` (GET with `variables`, POST for mutations), bearer `AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA` (app id 3033300), the session's cookies and `x-csrf-token` = ct0.
- 89 operation ids extracted from dm-core (`.scratch` copy: xchatOpIds.json). The reading ones:

| Operation | id |
|---|---|
| GetInitialXChatPageQuery | Q4Mw0C6YcnjJac21wq-5NA |
| GetInboxPageRequestQuery | txrXftx8RcSvw9jCjwRZWA |
| GetInboxPageConversationDataQuery | 4T3Z2Rwf_1SdOA6b-Oi5-w |
| GetMessageRequestsPageQuery | 9ZPeVUiUU2_iLiGecVDydg |
| GetConversationPageQuery | GX9ZijkxG8AqRMQVD7hMnQ |
| GetMessageEventsPageQuery | 8ds29Y40jrxh_MZDbqWy0A |
| GenerateXChatTokenMutation (Juicebox auth token) | Qh3fZRjPPtPoHYR_2sCZsA |
| FetchSelfCustodyBackupQuery | W31ToTUKEssJ8CEtwCfALQ |
| GetPublicKeysQuery | C-YphxeIcPLOGtFNGhkuOw |
| XChatInitiatePasscodeRetrievalMutation | nTsYB72LJ1it6qlLt0EexQ |

## What a read returns (live, xAccount, GetInitialXChatPageQuery with `{}`: HTTP 200)

- `get_initial_chat_page.items[]`: one per conversation (`conversation_detail.conversation_id` like `<theirId>:<ourId>`, participants with screen names), `latest_message_events[]`, `latest_conversation_key_change_events[]`, `latest_read_events_per_participant`, plus `inboxCursor` for paging and `message_requests_count`.
- Each message event is a base64 Thrift struct: event id, conversation id, sender id, timestamp (ms), and either plain text (messages sent through the old DM API show in clear) or an encrypted payload with a JWT naming the sender (`requestingUser`) and recipient.
- @<name:2>'s conversation held two encrypted events from her at 1792985775141 and 1792985822253 ms (03:36:15 and 03:37:02 UTC 2026-10-26).

## So

1. **Who replied and when** can be read now with the session alone: sender id and time are in the clear.
2. **What they said** needs the account's X Chat private key: the PIN recovers it through Juicebox (realms above, auth token from `GenerateXChatTokenMutation`), it opens the conversation key from the key-change events, and that opens the message payload.

## Live

New messages arrive by push, not by reading the inbox: one socket to `wss://chat-ws.x.com`, a KeepAlive every 30 s, each message decrypted as it lands. How it works, what was seen live and how to check it again: [live.md](live.md).

## Opening one chat, and what X's app does on a 429 (2026-10-29)

Read from X's shipped chat code (`assets/dm-core-DNH_F-Zu.js`, 11.7 MB, from `https://chat.x.com/embed-v1.json`). rea's whole-bundle read timed out at 240 s (partial Evidence `ev_f21c68f1…`), so these come from the bundle's own bytes:

- **Opening a chat** is `GetInboxPageConversationDataQuery` (`4T3Z2Rwf_1SdOA6b-Oi5-w`) with `conversation_ids: [<id>]` and `include_user_public_keys: false`. It returns that conversation's `latest_message_events` and `latest_conversation_key_change_events`. It never reads the whole inbox.
- **Older messages** come from `GetConversationPageQuery` (`GX9ZijkxG8AqRMQVD7hMnQ`), which the app logs as `fetchOlderMessages … from <sequence id> oldestCKey=<key version>`. Its variables are `conversation_id`, `min_local_sequence_id` (the oldest `MessageEvent.sequence_id` held, Thrift field 1) and `min_conversation_key_version` (the oldest key version held: `MessageCreateEvent.conversation_key_version`, field 101 of `detail.messageCreateEvent`). It answers with `encoded_message_events`, `missing_conversation_key_change_events` and `has_more`. `0` for either variable is refused (`BadRequest`, code 214).
- **On a 429** the app does not retry. Its only automatic retry is Ktor's `HttpRequestRetry`, whose condition is `500 <= status <= 599`. A 429 becomes `TooManyRequests` (an `HttpException` carrying `retryAfterSeconds` from `Retry-After`) and the request ends there.

log does the same. `log twitter dms --with <handle>` and `--conversation <a:b>` open one chat with `GetInboxPageConversationDataQuery`, then page back with `GetConversationPageQuery` up to 5 times, 1.5 s apart, while X says `has_more` (`client.get_xchat_conversation`). A 429 stops the read and pauses the account's governor, with nothing retried (rule 94). Checked live on 2026-10-29: @<name:1>'s thread took 4 requests in total (the legacy thread, the chat, two older pages), where the old path pulled up to 30 inbox pages back to back.

## Catching up: only what is new (2026-10-30)

`log twitter dms` took 32 to 90 s a read: every run unlocked the PIN through Juicebox (2.1 s), pulled the whole X Chat inbox (23 `GetInboxPageRequestQuery` pages back to back, 11.6 s), fetched every participant's keys and decrypted everything (3 s), then paged the old DM inbox with 1.5 s gaps (8 s). Nothing was kept between runs.

X's own chat app doesn't do that. Read from `assets/dm-core-C1AlWU5D.js` (11.7 MB, build `d44a8531a879caf9c7543bb1afda9e0f1da43cd2` from `https://chat.x.com/embed-v1.json`): it keeps a local database (SQLDelight, `inboxConversationLocalPaginationPageSize`), pulls the inbox once (`GotInboxInitialPageAndProcessedFirstPage`, then `AfterFirstInboxPage` in the background) and after that catches up by sequence number: `MessagePullCoordinator`, `PullMessagesInstruction(sequence_start=…)` over the socket, and over GraphQL `GetMessageEventsPageQuery` (`8ds29Y40jrxh_MZDbqWy0A`):

```graphql
query GetMessageEventsPageQuery($continue_cursor: XChatGetMessageEventsPageContinueCursorInput, $query_settings: XChatPageQuerySettingsInput)
# cursor: XChatGetMessageEventsPageEndCursor { pull_finished } | XChatGetMessageEventsPageContinueCursor { max_local_sequence_id }
# answer: encoded_message_events, message_requests_count
```

`continue_cursor.max_local_sequence_id` is the newest event the client holds; an event's sequence id is its event id (Thrift field 1). Checked live on xAccount (2026-10-30): from the newest event kept on 29 Oct 04:22 UTC, one call answered 61 events across 16 conversations in 1.4 s with `pull_finished: true`; with nothing new, one call answers none.

rea read the whole bundle (`rea analyze-javascript-application`, Evidence `ev_a5489f350157a3fa307746e0ac39e035c95c93ca11b9d8472524771c3d440928`). Its semantic graph is partial on this minified Kotlin build: it stopped at its 20,000-node ceiling, with 117,370 dynamic calls and 336,952 ambiguous object flows left unresolved, before it reached the pull code. The query text, the cursor types and the pull log lines above are the bundle's own bytes.

What log does now (`client.get_xchat_updates`, `client.open_xchat_events` in `vendor/twikit`; `python/twitterApi/inboxSync.py`):

1. The first read takes everything once and keeps it in `~/.logCli/twitter/<account>/inboxSync.json` with the newest sequence id.
2. Every read after asks `GetMessageEventsPageQuery` from that sequence id, beside one `dm/inbox_initial_state` for the old DMs, both at once. Nothing new: no PIN unlock, no keys, no decrypt.
3. Something new: unlock once, read only those conversations' keys and participants (`GetInboxPageConversationDataQuery`, up to 20 ids a call), decrypt only the new events. Each event is kept once by its id.
4. The conversations that changed are saved for `log search`, and the index embeds only the chunks that are new or changed (`updateIndex`).

Measured on xAccount, 2026-10-30, six reads 10 s apart with nothing new: the engine took p50 1.27 s, max 1.44 s (2 requests); the whole command p50 6.4 s, max 9.1 s, the rest being Bun and Python start-up and the Twenty lookups. The first read, which fills the store, took 21.7 s once.

### Start-up cut (2026-10-30)

Of the ~6 s a read took after the sync, about 1.3 s was X. The rest:

- **Python, 1.73 s → 0.96 s.** `import twikit` loaded js2py (0.69 s, through `twikit.ui_metrics`) and the captcha solver with numpy (0.36 s) on every run, though only the password login uses them. Both now load when used (vendor/twikit, rule 81).
- **The account lookup, about 0.6 s less.** The account's id is kept in `~/.logCli/twitter/<account>/session.json` (not a secret), so the X Chat PIN is fetched at the same time as the account row. The session is written back only when the state or a cookie changed, or once an hour (`SESSION_REWRITE_MS`), instead of on every read.
- **Commands load only when run (2026-10-30).** `bin/log.ts` used to import all 60 commands and their libraries (about 770 ms) before running one. It now looks the command up in `src/cli/runner/helpers/commandIndex.ts`, which `bun run docs:build` writes from `COMMANDS` and `check:docs` keeps in step, and imports only that command's module (`runFast`, `src/cli/runner/client.ts`). Help and unknown commands still load the whole catalog. That is the pattern OpenCode moved to for its CLI (anomalyco/opencode PR 27800). The Twenty client's 3.6 MB type map was also loaded lazily then (log no longer has a Twenty client). A command now starts in about 310 ms instead of 765 ms. Bun's compiled bytecode build (`bun build --compile --bytecode`) would cut parsing further, but it only works with the Bun version that built it, so it isn't used.

Six reads with nothing new, 10 s apart: the whole command p50 4.6 s, max 6.5 s (was p50 6.4 s, max 9.1 s); the engine p50 1.3 s. With commands loaded only when run: p50 3.9 s, max 6.0 s.

**No network for "who's waiting".** The engine records the account's user id in the store, and `log twitter chat watch --inbox` writes every message X pushes into it (each kept once, the sequence id left alone so the next sync still reads everything after it). The SessionStart hook reads the store and puts who wrote last into the agent's context in about 0.45 s, with nothing fetched (`storedInboxContext`, `src/inbox/watch`).

## Messages that "could not be decrypted" (2026-10-30)

The saved PIN was never the problem. On xAccount 242 of 1,964 stored X Chat messages showed as "(could not decrypt)", among them one contact's three replies, another's latest, a third's first line and all 53 of a five-person group chat. Four causes, each read from chat-xdk's own answer:

- **The key change wasn't in the batch.** chat-xdk said so itself: "Message encrypted with key version '1793245813830' but no matching key found. Available versions: []. Include the conversation's KeyChange events in the batch". A catch-up read (`GetMessageEventsPageQuery`) brings new messages but not the key changes that open them. Now a failure like that is answered the way X's app does it: `GetConversationPageQuery` from the failing message's sequence id and the oldest key version held, taking its `missing_conversation_key_change_events`, then decrypting again (`_xchat_missing_keys`, `_xchat_fetch_key_changes`).
- **The key change was there but its signer's key wasn't.** Since sequence `<id:1>` chat-xdk keeps a key change only when it can verify its sender's signature (`enforce_ckey_signatures`, `vendor/chatXdk/crates/core/src/core.rs`). In a group the member who rotated the key isn't always a current participant, so their signing key was never fetched and every key was dropped: `extract_conversation_keys` opened 20 versions of the group's key, `decrypt_events` kept none. Every event's sender is now in the public-key lookup. The group: 141 of 142 open; the one left (12 July) is under a key older than the oldest page X answers.
- **It opened, but wasn't text.** 180 had no error at all: reactions, edits, photos, shared posts and read markers, where only `content.text` was read. chat-xdk tags each with `content_type`: a reaction is now `(reacted 🔥)`, an edit `(edited) …`, a photo `(image: name.jpg)`, a shared post or link its URL, and a read marker is hidden. Jash's "could not decrypt" was an edit of his message before it.
- **Group ids went to the old DM path.** `--conversation g…` has no `:`, so it was read as a legacy DM and came back empty. `is_xchat_id` routes `g<digits>` to X Chat.

Messages held from before the fix are opened again when their chat is read (`--with`, `--conversation`: up to 5, one `GetConversationPageQuery` each from just past the message), and by the inbox read itself, up to 3 conversations a sync, each message retried once a day for 7 days (`reopen_unopened`), then named `neverOpens` with why. A message that won't open is listed, never dropped: the chat read shows it as `(could not open: …)` with `unopened: true` and counts it in `unopened` (`xchat_shown`). The older-page read also takes the key version from chat-xdk (`_xchat_versions`) when the event's Thrift doesn't give it.

## Live messages that failed after a catch-up (2026-12-22)

824 pushed messages on one account waited for a key, and 804 of them landed after a catch-up had closed, not during it. The live watch and the catch-up share one client. Each catch-up unlocked again and put a new, empty chat-xdk `Chat` in the client, while the client still believed its signing keys were set. chat-xdk then dropped every key change as unverified, so the watch's next message failed with "Available versions: []" until another read happened to load that chat. A message opened later was older than the next gap, so the catch-up skipped it and the inbox never got it.

```
live push -> client's Chat (keys held) -> opens
catch-up  -> unlock -> NEW empty Chat replaces it
live push -> no key, no signers -> waitingForKey -> opened hours later -> older than the gap -> not in the inbox
```

Now an unlock keeps the chat already open, signing keys only add up, every opened conversation key is used, and a message that still can't open keeps its encrypted source, a named state and a bounded number of tries ([REQ-XCHAT-16 to 18](../../../specs/xChat.md)). `python/twitterApi/test_xchatKeys.py` runs each case on the real chat-xdk with made-up people and keys; `python/twitterApi/xchatMessageModel` checks the message's states in TLA+.

## Media: photos, gifs, videos and files

Read from X's own chat app (2026-11-02): its media code lives outside x.com's main bundle, in the X Chat embed (`chat.x.com/embed-v1.json`, then `abs.twimg.com/x-web/xchat/embed/`, `dm-core`). Its `resolveMediaImmediately` takes the attachment (`DmMessageEntryAttachment.Media.FromServer`: `mediaHashKey`, `filename`, `fileSize`, `convKeyVersion`, `mediaHashBase64`), downloads `https://ton.x.com/i/ton/data/xchat_media/<conversationId>/<mediaHashKey>` with the session's cookies only (its fetch layer adds no headers for ton.x.com), and opens it with the conversation key of that version (chat-xdk `decrypt_stream`).

The engine does the same: `message_of` keeps each attachment's `media_hash_key` and the message's `key_version`, `_xchat_decrypt` keeps every conversation key it opens, `Client.get_xchat_media` downloads and decrypts through the account's one session, and the conversation read saves it under `~/.logCli/twitter/<account>/media/<conversation>/` and puts `(image saved: <path>)` on the message.
