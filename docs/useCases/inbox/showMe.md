# Showing it as a view: generative UI in the chat

The owner wants to see something rather than read it. People, conversations, memories, who is waiting and the network are drawn in the log Map first, one call carrying every person's context beside it; text is only for hosts that cannot draw. Figures (counts, a chart of DMs) are drawn as log's cards with `report`. It reads only and sends nothing.

How the owner asks for it: "show me who has been messaging me", "make a report of my DMs", "chart of who messages me most", "a dashboard of my inbox", "show me <person>", "who is waiting on me", "what did <person> say about <thing>", "show me the people who messaged me this week"

## Run it from a fresh context

Say: **"go on docs/useCases/inbox/showMe.md"** and what to show. The agent reads this page and the `ui` guide (`getGuide({ topic: "ui" })`) and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["1. Draw it in the log Map: a person person , who waits on the owne…<br/><i>logMap</i>"]
  s1["2. Figures the map does not draw: one call with the data, and code…<br/><i>report</i>"]
  s2["3. Fix and call again if the view is refused: the refusal names th…<br/><i>report</i>"]
  s3["4. Say what it means in a sentence or two, not the numbers again<br/><i>the reply</i>"]
  s4["5. Act on what the person clicks: an ask from the view (a follow-u…<br/><i>the tools that ask needs</i>"]
  s0 --> s1
  s1 --> s2
  s2 --> s3
  s3 --> s4
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Draw it in the log Map: a person `{ person }`, who waits on the owner `{ from: "waiting" }`, what someone said about something `{ search: "<person> <thing>" }`, anything else `{ find }` | `logMap` | the map is shown with the context list beside it, or the text says `drawn: false` |
| 2 | Figures the map does not draw: one call with the data, and code when the question needs its own layout. `data: { dms: { source: "twitterDmsBySender", since: "30d" } }` alone draws the starter view. log.db holds only what has been read, so read a stale inbox first (`twitterDms`, rule 160) | `report` { title, subtitle?, data, code? } | the answer says the view is shown, or carries it as text |
| 3 | Fix and call again if the view is refused: the refusal names the line or field | `report` | the view is shown |
| 4 | Say what it means in a sentence or two, not the numbers again | the reply | the owner has the point of it |
| 5 | Act on what the person clicks: an ask from the view (a follow-up, "draft a reply") arrives as their next message, and a point arrives as context | the tools that ask needs | the ask is done through its own gates |

## What to know

- **Where it draws.** Claude, ChatGPT and Cursor draw the view inline, because they are MCP Apps hosts, and Hermes Desktop draws it from the `::logview` line the answer names. A live browser for signing in is the sign-in play's (`inbox/signIn`), not this one. Claude Code, Codex and the rest get the same view as text, which is shown as it is.
- **The view never acts.** A button in it can only put a question into the chat or tell the agent what the person is pointing at. Every send still goes through its own tool, its dry run and `confirmLive` (rule 8).
- **One call is the norm.** The data comes in the same call, so the view needs no fetching. `useTool` inside a view is for data that changes while it is open, and it only calls read tools.
- **The starter view, and when to write your own.** With only data, the starter view shows the 30 days in four numbers (messages, the top 10's share, new this week, the busiest day), then the daily line, who messages most, and a table of people that opens a page for each. Write code when the question is narrower than that.

## Related

- Up: [All use cases](../README.md)
- [Connect your agent](../../mcp.md) · [Trust](../../trust.md)
