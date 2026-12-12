# Telegram

Made by `log new platform telegram`. Telegram is a platform of its own: every command is `log telegram <command> …`, and each one is an MCP tool named `telegram<Command>`.

## What is here

| Part | Where |
| --- | --- |
| The accounts | The account store `socialAccounts` with platform `TELEGRAM` |
| The session (find the account, its gate, its engine, the answer back to the account store) | `src/telegram/account/session`, on the shared `src/platformKit/session` |
| The commands | `src/cli/telegram/index.ts`: `log telegram session check` (MCP `telegramSessionCheck`), `signIn` (`telegramSessionSignIn`), `import` (`telegramSessionImport`), `info` (`telegramSessionInfo`); `src/cli/telegram/chats`: `log telegram chats` (`telegramChats`) and `read` (`telegramRead`); `src/cli/telegram/group`: `log telegram group info\|leave\|join` (`telegramGroupInfo`, `telegramGroupLeave`, `telegramGroupJoin`); `src/cli/telegram/api`: `log telegram api methods\|call` (`telegramApiMethods`, `telegramApiCall`) |
| Telegram Web A's methods | `src/telegram/api/methods`: every function in `vendor/telegramWebA/api.tl` with its id and what runs it (`TELEGRAM_ACTIONS`, `isReadMethod`, `WRITE_REFUSED`); the engine's schema is merged in `python/telegramApi/schema.py` (layer 234) |
| The engine | `python/telegramApi/engine.py`, on the shared `python/platformKit/engine.py`; each account's governor is under `~/.logCli/telegram/<account>` |
| The client | `vendor/telegramClient` |

## Next

1. The client is vendored: `vendor/telegramClient` holds `telegram-client.py` from stephancill/stupid-social, a dependency-free MTProto 2.0 client, with `TelegramSchema.tl` (layer 225) beside it.
2. `ping` in `python/telegramApi/engine.py` reads the account's saved MTProto session and asks Telegram who it is (`users.getUsers` with `inputUserSelf`).
3. Sign-in is `log telegram session signIn --account <a> [--phone +…] [--code …] [--password «redacted-secret» --apply --approvedBy <who>`; it needs `TELEGRAM_APP_ID` and `TELEGRAM_APP_API_HASH` from https://my.telegram.org. Then add each chat family as an action in the engine, a command in `src/cli/telegram` and its rules in `COMMAND_RULES`, with a `…Live` flag for anything that acts on Telegram.
4. `log telegram session import --account <a>` reuses the account's existing web session instead: it takes Telegram Web A's `account1` (its auth keys per data centre) from the saved storage origins in the account store and hands the key to the engine, then checks it against Telegram. `info` shows the data centre and key id it holds. The engine defaults `TELEGRAM_APP_ID`/`TELEGRAM_APP_API_HASH` to the web client's public pair when none is set, because that is the client the imported key belongs to.

5. The engine speaks Telegram Web A's schema (layer 234, `LAYER` in telegram-tt's `src/lib/gramjs/tl/AllTLObjects.ts` at the vendored commit), merged with the client's MTProto service types. Chats, reading, group info, leave and join are their own commands; any other Web A method runs through `log telegram api call`, a read straight away and one that acts only with `--live --approvedBy`. A live leave or join keeps its request, Telegram's answer and the read-back under `~/.logCli/telegram/<account>/runs/`.

6. `log telegram watch` (`telegramWatch`) is the account's one live connection: it takes messages in as Telegram pushes them, catches up after a drop with `updates.getDifference`, and the inbox hook keeps it running. `log telegram send` (`telegramSend`) writes through the claim, the governor and the voice gate, one message per line. `log telegram read` answers from log.db once the watcher is live. What each event is and where it lands: [Telegram events](events/README.md).

## Related

- Up: [All use cases](../../useCases/README.md)
- [Telegram spec](../../specs/telegram.md) · [Telegram guide](../../guides/telegram.md)
