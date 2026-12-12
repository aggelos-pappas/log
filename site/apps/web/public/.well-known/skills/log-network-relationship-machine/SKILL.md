---
name: log-network-relationship-machine
description: "Relationship state machine. A log play (docs/useCases/network/relationshipMachine.md): Anything about a person, a room or the network is drawn in the log Map first, with all its context: people are shown, not listed in text. Each platform has its own states and moves, read from what really happens there: on X follows, groups and circles, engagements on your posts (like, reply, quote, repost, mention), the DM and the conversation; on Discord a shared server, the same channel, replies or mentions in a channel, a DM opened (by them or by you) and the conversation, named with the real server and channel and who could introduce you; Instagram, Slack and the rest have their own. Every move is labelled with that platform's log tool. Someone linked across platforms shows one lane per platform, joined on them, standing where they are furthest along. Each step is a card on the map: open it and it"
when_to_use: "Use when the owner asks for this, in words like: \"where am I with <person>\", \"where are we at with <person>\", \"how do I reach <person>\", \"who can introduce me to <person>\", \"who is <person>\", \"what do I know about <person>\", \"who is in <room>\", \"show me my network\", \"show <server> on the map\"."
metadata:
  summary: "Relationship state machine"
---

# Relationship state machine

This is the log play `network/relationshipMachine`. Before anything else, call the log MCP tool `getGuide({ useCase: "network/relationshipMachine" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Anything about a person, a room or the network is drawn in the log Map first, with all its context: people are shown, not listed in text. Each platform has its own states and moves, read from what really happens there: on X follows, groups and circles, engagements on your posts (like, reply, quote, repost, mention), the DM and the conversation; on Discord a shared server, the same channel, replies or mentions in a channel, a DM opened (by them or by you) and the conversation, named with the real server and channel and who could introduce you; Instagram, Slack and the rest have their own. Every move is labelled with that platform's log tool. Someone linked across platforms shows one lane per platform, joined on them, standing where they are furthest along. Each step is a card on the map: open it and it quotes the real messages behind that step, who said each and when, and the person's current facts sit beside the steps, each with the line it came from. The same map shows the route to someone through the people you know, the people in a room or a server, the nodes a read-only Cypher query returns, and your whole network by state. Next to the map, the chat gets one context list: who they are, what they said, who is waiting on you, what was promised or is owed, and who could introduce you.

How the owner asks for it: "where am I with <person>", "where are we at with <person>", "how do I reach <person>", "who can introduce me to <person>", "who is <person>", "what do I know about <person>", "who is in <room>", "show me my network", "show <server> on the map".

## Run it from a fresh context

Say: **"go on docs/useCases/network/relationshipMachine.md"**. The agent reads this page and runs the steps. Nothing is sent: every step reads log.db and the Relate graph.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | One person (where you stand, who they are, what you know): draw their steps with the messages behind each, their current facts and the next move | `logMap` { from: "relationships", person } | the map is shown with the context list beside it, or the text says where they stand, what was said and the next move |
| 2 | The way to someone: you, then who could introduce you, then them, each with their context and how each talk goes | `logMap` { from: "relationships", to } | one zoom into The way to <person> shows every person on the way with their context cards |
| 3 | A room, a server or a read-only Cypher query: the people and rooms around it | `logMap` { from: "relationships", room } (or server, or cypher) | the subgraph is drawn; a query that would write is refused |
| 4 | The whole network: the people standing in each state, who matters first, with +N more behind a page | `logMap` { from: "relationships" } | each state's region lists its people with their facts and next move |
| 5 | Only when the map is refused with `relateMachineNoGraph` or looks behind: how far the graph is behind log.db, then build it and draw again | `relateStatus` {} | its event number; no graph means `relateBuild` {} first |
| 6 | The owner picks a move; it goes through that move's own play and gates, never from the view | the agent | the owner's yes for each send |

## What to know

- **One view.** Relate is drawn only in the log Map; there is no separate state machine or network map tool. Hosts that can't draw get the same answer as text: the path taken, what was said at each step and the current facts.
- **The context list** comes back with every `logMap` call, not only this one, in `structuredContent.context` and the text, one shape for every platform: `{ kind: person | room | fact | message | opportunity | memory, title, text, who, where, platform, at, how, introducers, source }`. Show it beside the map.
- **Cypher reads only.** The query is checked before it runs; anything that would create, merge, set or delete is refused (`relateMachineReadOnly`), and at most 100 rows are read. Return nodes, relationships or paths (`RETURN p`) to have something to draw.
- **Where the states come from:** one ladder per platform in `LADDERS` (`src/relate/machine/types.ts`). Follows and engagements come from log.db's interactions (their first time), servers, channels and groups from the graph's rooms (a channel counts once you have both written in it), replies and mentions from the graph's `REPLIED_TO` and `MENTIONED` edges either way, DMs from the first message each way, and the network map's ring when log.db has nothing else.
- **The messages behind a step** are the one sent at that step's time, then their and your next lines in that chat before the next step, from log.db; when log.db has none (a shared graph file), the graph's `Episode` nodes behind the facts. A like or reply on your post quotes the post.
- **The network's states.** Each state shows up to six people, ordered by who matters: recent activity, fit, and an open promise about them. One state pages with `state` and `cursor`; `quiet: true` lists only those gone quiet for 14 days or more.
- **Bots are not people.** The network leaves out what log.db knows to be automated or a system account: its own pipeline's bot verdict, a stored profile flag, a hand label, a name that says bot on a word boundary, and the platform account itself. The person view still answers for them.
- **Group chats are their own room.** A Discord group DM is not a channel and not a direct chat: it never puts anyone at "Same channel", it is never read as a DM, and its name is shown without a `#`.
- Rebuild the graph (`relateBuild`) after new conversations so the map moves on.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Who to talk to next](../log-network-who-to-talk-to/SKILL.md)
- [The Relate graph](https://github.com/matthewdonsemail-lab/log/blob/main/docs/relateGraph.md)
- [Design research (history)](https://github.com/matthewdonsemail-lab/log/blob/main/docs/decisions/relateApp/research.md)
