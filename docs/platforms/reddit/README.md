# Reddit

Made by `log new platform reddit`. Reddit is a platform of its own: every command is `log reddit <command> …`, and each one is an MCP tool named `reddit<Command>`.

## What is here

| Part | Where |
| --- | --- |
| The accounts | `socialAccounts` with platform `REDDIT`, in the local account store `~/.logCli/localAccounts.json` |
| The session (find the account, its gate, its engine, the answer back to the account row) | `src/reddit/account/session`, on the shared `src/platformKit/session` |
| The commands | `src/cli/reddit/index.ts`: `log reddit session check` (MCP `redditSessionCheck`) |
| The engine | `python/redditApi/engine.py`, on the shared `python/platformKit/engine.py`; each account's governor is under `~/.logCli/reddit/<account>` |
| The client | not vendored yet |

## Global post search

[`log reddit search`](../../../src/cli/reddit/search.ts) submits the query in the signed-in account browser and reads the Posts tab in display order. The limit caps the number of unique posts returned. When Reddit advertises a continuation cursor, Log scrolls through the recorded browser flow and checks the corresponding response before following the next cursor. Search ends at the requested limit or when Reddit stops advertising a continuation. A refused, failed or unconfirmed continuation returns an error.

Use `--absolute` to submit the term in double quotes. For example, `--query 'unidentified submerged objects' --absolute` submits `"unidentified submerged objects"` to Reddit.

## Engine scaffold

1. Vendor Reddit's client under `vendor/<library>` and set `LIBRARY` in `python/redditApi/engine.py`.
2. Fill in `ping` there: call Reddit with the account's cookies and answer `loginState` from Reddit's own answer.
3. Add each family as an action in the engine, a command in `src/cli/reddit` and its rules in `COMMAND_RULES`, with a `…Live` flag for anything that acts on Reddit.
