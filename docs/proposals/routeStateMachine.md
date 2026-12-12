# The route state machine: action guides and presentation recipes

Related: #462, #466, #475, #476, #479. Read with [the MCP server spec](../specs/mcpServer.md), [the UI guide](../guides/ui.md) and [the log map](../specs/mcpServer.md#req-mcp-32-the-log-map-is-an-mcp-app-that-draws-what-log-remembers-and-stays-current).

## The problem

One surface answered two different questions with one decision. "Who is waiting on me" is a read that should produce a result; "show me them in the cards" is only a different way to show that same result. Today the second ask goes back through the same router, which can load another action play, read the inbox again, or hand the model a generic guide and let it rebuild cards from prose. The trace shows no typed result passing between the two turns, and the guide can still call `report` the default for a result that is not a chart.

## The three kinds of page

| Page | What it is | May it act? | May it read a platform? |
| --- | --- | --- | --- |
| `guide` / `topic` | Reference only: how a family of tools works | no | no |
| `play` | An authorized action workflow with gates, steps and a loaded handle | yes, through its gates | only as its steps say |
| `recipe` | A read-only data source plus its presentation contract | no | no; it reads log.db and the Relate graph |

A presentation is a recipe plus a host adapter. It is never a play, and choosing one never changes which action is authorized.

## The state machine

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> resolved: INTENT (action? presentation?)
  resolved --> acting: ACT (only a selected action)
  resolved --> presenting: PRESENT
  presenting --> delivered: PRIOR result (ids, scope and freshness reused)
  presenting --> fallback: no prior result
  acting --> resolved: the play ends
  delivered --> resolved: a new INTENT
  fallback --> resolved: a new INTENT
  resolved --> idle: CLEAR
```

The two rules the diagram carries:

- `PRESENT` has no edge to `acting`. A presentation never authorizes an action, and `ACT` with no selected action lands in `fallback` rather than loading anything.
- `delivered` reuses the prior result. It carries no read step, so a switch from the map to the cards does not sync the inbox again.

The implementation is `routeTransition` and `resolveRoute` in `src/useCases/router/routeState.ts`; `stateDiagram()` returns this diagram so the doc and the code cannot drift.

## The typed result reference

`RouteResultRef` is what one read leaves behind for the next turn:

| Field | Meaning |
| --- | --- |
| `id` | A stable id for the cohort (kind, scope, source and the first ids) |
| `source` | The tool that produced it |
| `kind` | `inbox`, `memory`, `people`, `cards` or `report` |
| `scope` | platform, account, chat, person and the query that was read |
| `ids` | The stable ids of each item, in the order read (capped) |
| `freshness` | When it was read, and how long it stays fresh |
| `coverage` | How many were shown, the total when known, and whether that is complete |
| `cursor` | The next page, when there is one |
| `presentation` | The last presentation it was drawn as |
| `recipe` | The card recipe it was built from, so it can be redrawn |

A result is kept for a day. It is reused even when it is stale, but the delivery text says so and offers to read it again; freshness is never silently reset by drawing it.

## Registered recipe-to-tool bindings

| Presentation | Tool | Input built from the reference |
| --- | --- | --- |
| map | `logMap` | `find` from the scope's query, `person` and `platform` when known |
| cards | `showCards` | `from`: the stored recipe, or one `waiting` line per inbox id, `person` per person, `find` for a memory query |
| report | `report` | none: report stays for explicit ad hoc charts |

`PRESENTATION_TOOLS` is the registry, and `deliveryFor` is the only place that turns a presentation into a tool call.

## How it is wired

1. Every tool result passes `withCallFooter` (`src/mcp/server/index.ts`). `resultOfTool` reads the cohort tools' structured answer into a `RouteResultRef` and `rememberRouteResult` keeps it for the caller's play handle (`src/mcp/server/helpers/activePlay.ts`, in the `activePlays` state body, beside the plays).
2. `getGuide({ ask })` (`src/mcp/server/helpers/guideAnswer.ts`) checks a pure presentation switch first. With a prior result it returns the delivery text and the exact tool call, and it loads no play. Without one it returns the explicit text fallback. Anything that brings new words still routes as before.
3. A view (`view/*`) records a reference too, so a switch after it can only be a presentation, never a new play.

Because every host reaches the same MCP guide and tool layer, the trace is the same in Hermes and Claude Code: the view does not load a play, the follow-up reuses the cohort, `report` and `showCards` are not called unless named, and nothing is fetched or sent.

## Done when

- [x] A typed outcome and an explicit state machine separate action selection from presentation selection.
- [x] The result reference carries scope, stable ids, freshness, coverage and a cursor.
- [x] A presentation switch reuses the prior cohort and never loads a play.
- [x] `report` is kept for explicit ad hoc charts.
- [x] Behavioral tests cover map to cards, cards to map, a stale reference, a missing reference, a view, and an ask that still acts.
- [ ] The prompt hook (`src/contextLayer/hook`) reads the same reference across turns, not only `getGuide`.
- [ ] Whole-ask p95/p99 and tool hops recorded on a real inbox ask, with a single render call for a known cohort.

Open questions: whether the reference should be keyed by chat session rather than play handle when the hook and the MCP server are separate processes, and which memory-map filters belong in the presentation contract rather than the tool's own input.
