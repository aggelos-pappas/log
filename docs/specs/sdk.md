---
title: "SDK"
---

# SDK

Code can call log through `src/sdk`. Each log tool is one typed method, written from log's own tool list, and every call goes through log's MCP server. The design and what comes next are in [the plan](../../plans/sdk/logSdk.md). Rules 1, 8, 55, 94, 105 and 163.

Related: [Specs](README.md), [what is proven about the methods](../../plans/sdk/actions.md), [the MCP server](mcpServer.md), [capabilities](capabilities.md), [SocialAPI's schema against log](../proposals/socialApiMap.md).

```ts
import { createLog } from "@listeningkit/log/src/sdk/index.ts";

const log = await createLog();
const { data } = await log.twitter.dms({ account: "myAccount", limit: 5 });
await log.close();
```

## The methods

### REQ-SDK-01: One method for each tool, written from the tool list

`sdkMethods` takes the tools of log's commands and saved flows, from the same builders the MCP server uses. `bun run docs:build` writes them to `src/sdk/client/generated/methods.ts`, and `check:docs` fails when that file is out of date. Nobody edits it. The guide, catalog and card tools aren't commands, so they have no method; `log.play` loads a guide's play.

Checked by: code and SubQ

### REQ-SDK-02: Names follow the command

A platform's tool is `log.<platform>.<rest>`. A shared tool is `log.<command>.<rest>`, or `log.<command>` when the command has no further words. Two tools with one name, a name that isn't camelCase, or one the client uses itself stop the build.

Checked by: code and SubQ

### REQ-SDK-03: Inputs are typed, and a live one needs its confirmation

Each method takes the tool's own fields with their types and allowed words. A field the tool requires is required. Where the tool requires `confirmLive`, its only type is `true`, so a Live method doesn't compile without it. Called from untyped code without `confirmLive: true`, it throws `LogRefusal` with `liveNotConfirmed` and sends nothing. log's server checks again.

Checked by: code and SubQ

## The calls

### REQ-SDK-04: Every call goes through log's MCP server

`createLog` starts `bin/logMcp.ts`, or connects to a running server by address and token, or takes a transport it is given. The client holds no session and imports no engine, so every gate and the governor apply to it. The play is the server's too: `log.play(useCase)` loads it, and a client that starts its own server shares it with every other local caller on the same log home, as MCP sessions do.

Checked by: code and SubQ

### REQ-SDK-05: A refusal and a lost answer are different errors, and neither is tried again

When a call is refused or fails, it throws `LogRefusal` with log's own error code and the whole answer. When no answer comes back, it throws `LogAnswerLost`, because log may still have done the action. An answer is a success only when it is ok, exits 0 and carries no error mark. The client never repeats a call by itself.

Checked by: code and SubQ

### REQ-SDK-06: A long run is followed to its end

A run that outlasts its call comes back with `exit` -1 and a job. `log.finish(answer)` follows that job with `jobStatus`, passes on each new progress line, and gives the final answer or throws the same errors. It takes a run as done only from an answer about that same run, which completed with a good result. Anything else that ends is a `LogAnswerLost`.

Checked by: code and SubQ

### REQ-SDK-08: What a method does is decided in one file, and proven

`src/sdk/client/helpers/decisions.ts` decides what is sent, what an answer means and when a run has ended. The client only carries that out. pdd-kit's `lsc` translates the file to Lean, and the theorems beside it cover every method in `methods.table.lean`, which `docs:build` writes from the same tools. `bun run prove:sdk` translates it again, builds the proofs, audits their axioms, compares Lean with TypeScript, drives the real client through every method, and checks that broken versions fail. It needs Lean and pdd-kit, so it is run by hand after a change to that file and isn't part of `check`.

Checked by: code and SubQ

## The map

### REQ-SDK-07: Every SocialAPI operation is accounted for

`src/sdk/socialApi/map.yaml` gives each operation of the vendored schema one status. The loader refuses a gap, an operation mapped twice, a tool log doesn't have or has retired, a partial with no note, and a schema file whose hash isn't the one the map names. `docs:build` writes `docs/proposals/socialApiMap.md` from it.

Checked by: code and SubQ
