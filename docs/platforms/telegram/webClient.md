# Telegram Web A: the bundle, its websockets, and naming its internal API calls

Recorded 2026-12-08 on mattTelegram with `log inspect` (run `~/.logCli/runs/inspect/20261208T164204_mattTelegram`), then named from the client's public source.

## The bundle

- The page is https://web.telegram.org/a/ - Telegram Web A (it calls itself "Telegram Web A"), version 13.0.5 (`aVersionTxt` answered `13.0.5`).
- Its entry bundle, from the run's HAR: `assets/index-rWKIZn0L.js` (829,874 bytes), with the `assets/*.js` chunks, `index.worker-DWkryeHX.js` (9,751 bytes) and `gpuCanvas.worker-Cmbb_oCm.js` (40,974 bytes).
- The MTProto client is gramjs, and it is **not** in the captured entry bundle: no `WebSocket`, `apiws` or socket string is in it. The page loads that code in a chunk on demand.
- The same client's source is public: **Ajaxy/telegram-tt** (Telegram Web A, GPL v3) - where every name below was read.

## The websockets

`wss://zws<N>.web.telegram.org/apiws` on port 443:

- `getDC` in `src/lib/gramjs/Utils.ts` names the hosts `zws1` … `zws5.web.telegram.org`, with `-1` added for the download DC.
- `getWebSocketLink` in `src/lib/gramjs/extensions/PromisedWebSockets.ts` builds `wss://<host>:<port>/apiws` (port 443; `ws://` otherwise; `_test` and `_premium` suffixes).

Seen in this run (HAR): `zws1-1` 273 sent / 547 received, 22.1 MB; `zws1` 106/185, 1.0 MB; `zws2-1` 16/39, 1.2 MB; `zws5-1` 9/20, 0.2 MB; `zws4-1` 9/9, 9 KB - 1,213 frames, all binary (opcode 2).

## The internal API calls

Every frame after the handshake is an MTProto 2.0 encrypted message: auth_key_id (8 bytes, plaintext), msg_key (16 bytes), then the AES-IGE payload. The method name is a constructor id inside the payload, so it can only be read by decrypting with the account's auth key. log never reads account keys, so a frame is known only by endpoint, direction, size and time.

The names themselves live in the TL schema the client ships:

- `src/lib/gramjs/tl/apiTl.ts` in Ajaxy/telegram-tt, e.g. `messages.getHistory#4423c5f8`.
- log's own `vendor/telegramClient/TelegramSchema.tl` (layer 225): the same names; a constructor id is the CRC32 of the name.

Search it through the GitHub API:

```bash
gh api "search/code?q=apiws+repo:Ajaxy/telegram-tt"
gh api repos/Ajaxy/telegram-tt/contents/src/lib/gramjs/tl/apiTl.ts --jq '.content' | base64 -d | grep '^messages\.getHistory'
```

To name the calls an account actually makes, call them through log's own engine (`python/telegramApi/engine.py`, on the account's saved session) - it logs each call by name - instead of decrypting the web client's frames.

## Leaving a group through the web UI

When the engine has no session, the saved web session in the account's browser can still act, one inspect step at a time (each step is `inspectDoLive` with `confirmLive`):

1. `inspect start --account <a> --url https://web.telegram.org/a/`, then `snapshot`.
2. `click <ref of the chat row>` - the chat opens.
3. `click <ref of the header "More options" button>` - the menu opens.
4. `click <ref of the "Leave Group" menuitem>`, then `click <ref of the "Leave Group" button in the dialog>`.

The menu items are not always in the snapshot right after step 3: at 2026-12-09 on mattTelegram the menu only appeared after a following failed click, and a private channel answered "Something went wrong / This channel is private" instead of a leave menu. Read each step's snapshot before the next click; refs change on every step.


## Related

- Up: [Telegram](README.md) · [Telegram spec](../../specs/telegram.md)
- [Telegram guide](../../guides/telegram.md)
- [Telegram open flow](flows/telegramOpen.md) · [Telegram chats read flow](flows/telegramChatsRead.md)
