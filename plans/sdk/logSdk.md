Status: draft

# log SDK Specification

| Author(s) | Tags |
| --- | --- |
| The owner | `sdk`, `mcp`, `socialApi` |

# Summary

- **What it does:** lets code call log the way SocialAPI's SDK lets code call theirs: `log.twitter.dms({ account })`, with every input typed.
- **Entrypoints:**
  - `createLog` → `createLog`: Connects to log and gives back every method.
  - `sdkMethods` → `sdkMethods`: Turns log's tool list into the methods.
  - `loadSocialApiMap` → `loadSocialApiMap`: Compares SocialAPI's schema with log's tools.

[Plan index](__plan__.md) · [Spec of what is built](../../docs/specs/sdk.md) · [The map](../../docs/proposals/socialApiMap.md) · [The vendored schema](../../vendor/socialApi/VENDORED.md)

```mermaid
flowchart LR
  T[log's commands and saved flows] --> G[docs:build]
  G --> M[Typed methods]
  M --> C[Code that uses the SDK]
  C --> S[log's MCP server]
  S --> W[Gates, governor, one owner per account]
  W --> P[The platform]
  A[SocialAPI's schema] --> K[The map]
  K --> N[What to build next]
```

**Caption:** The methods come from log's own tool list, and every call goes through log's own server. SocialAPI's schema is only compared with log. Their service is never called.

## Decisions

- **Generated from log's tools, not from SocialAPI's schema.** Of their 225 operations, log fully does 16 and partly does 33 ([the map](../../docs/proposals/socialApiMap.md)). Methods made from their schema would mostly be empty, and would leave out most of what log does.
- **What is taken from SocialAPI.** One typed method for each operation, and an SDK that is generated and never edited by hand. Later also what a conversation, message, comment and post carry.
- **Methods are grouped by platform.** `log.twitter.dms`, `log.discord.send`. What works on any platform is grouped by its command: `log.messages.send`. The names are log's own command words, so the CLI, the MCP tools and the SDK say the same thing.
- **Live actions stay separate.** `log.twitter.dm` is a dry run and `log.twitter.dmLive` sends. The Live one doesn't compile without `confirmLive: true`.
- **Calls go through the MCP server.** The SDK holds no session, cookie or engine. The governor, the claims, the voice check, the play check and the live confirmation all run in the server, so the SDK can't go around them.
- **A refusal is thrown and never tried again** (rule 94). A lost answer is a different error, because log may still have done the action.
- **It lives in log's own package.** `src/sdk`, imported as `@listeningkit/log/src/sdk/index.ts`. It runs on Bun, as log does. This is an assumed decision: a package of its own can come later without changing a method.

# Entrypoints

## 1. `createLog` → [`createLog`](../../src/sdk/client/client.ts)

- **Description:** Connects to log and gives back every method.

It starts log's MCP server on this machine, or connects to one that is already running at an address with its token.

```ts
import { createLog } from "@listeningkit/log/src/sdk/index.ts";

const log = await createLog();
const { data } = await log.twitter.dms({ account: "myAccount", limit: 5 });
await log.close();
```

A send also needs a play loaded first, as it does over MCP: `await log.play("twitter/dmInbox")`. On one machine that play is shared: log keeps one for all local callers for two idle hours, so a program can send under a play another session loaded, as MCP sessions can today.

| Error | When |
| --- | --- |
| `LogRefusal` | The call was refused, or the command failed. `code` is log's own error code. An unconfirmed live call is refused here and never sent |
| `LogAnswerLost` | No usable answer: the time ran out, the connection broke, the caller stopped waiting, or a followed run ended with no result of its own |

These rules are [proven in Lean for every method](actions.md).

## 2. `sdkMethods` → [`sdkMethods`](../../src/sdk/catalog/client.ts)

- **Description:** Turns log's tool list into the methods.

`bun run docs:build` writes them to `src/sdk/client/generated/methods.ts`. `check:docs` runs on every commit and fails when that file is behind the tools, so the SDK can't drift.

## 3. `loadSocialApiMap` → [`loadSocialApiMap`](../../src/sdk/socialApi/client.ts)

- **Description:** Compares SocialAPI's schema with log's tools.

It refuses the map when an operation has no entry, when a tool doesn't exist or is retired, and when the vendored file isn't the one the map was written for.

# Slices

| Slice | What it adds | State |
| --- | --- | --- |
| 1 | Every tool as a typed method, over stdio or HTTP, with refusals, plays and long runs | built |
| 2 | Typed answers for conversations and messages, one shape on every platform, with the fields SocialAPI's `InboxConversation` and `InboxMessage` carry, in camelCase | planned |
| 3 | The same for comments, posts and accounts, and `next` for the following page | planned |
| 4 | Messages as they land: `for await (const message of log.messages.stream(...))`, on the watchers log already runs | planned |

Until slice 2, an answer's `data` is what the command prints as JSON, and its type is `unknown`.

What log itself lacks is a separate question from the SDK. [The map](../../docs/proposals/socialApiMap.md) lists those operations. Each one becomes a log command first, and then the SDK has it by itself.
