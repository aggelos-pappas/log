---
name: log-people-hate-list
description: "The hate list. A log play (docs/useCases/people/hateList.md): Some people asked the owner for work and never paid, or he simply doesn't want to deal with them any more. The hate list keeps them out of every list that asks him to act: who is waiting on him, who opened his message without answering, and the reach-out cards. Their messages are still stored and readable, and their person card says they are on the list. It covers every account linked to the same person. Taking someone off brings them back."
when_to_use: "Use when the owner asks for this, in words like: \"add him to my hate list\", \"I hate this guy\", \"I don't want to deal with them any more\", \"take her off the hate list\", \"who's on my hate list\""
metadata:
  summary: "The hate list"
---

# The hate list

This is the log play `people/hateList`. Before anything else, call the log MCP tool `getGuide({ useCase: "people/hateList" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Some people asked the owner for work and never paid, or he simply doesn't want to deal with them any more. The hate list keeps them out of every list that asks him to act: who is waiting on him, who opened his message without answering, and the reach-out cards. Their messages are still stored and readable, and their person card says they are on the list. It covers every account linked to the same person. Taking someone off brings them back.

This is about people. To mute a whole server or one chat in the live push, use [Ignoring a server or a chat](../log-inbox-ignore-server/SKILL.md).

How the owner asks for it: "add him to my hate list", "I hate this guy", "I don't want to deal with them any more", "take her off the hate list", "who's on my hate list"

## Run it from a fresh context

Say: **"go on docs/useCases/people/hateList.md for <who>"**. The agent reads this page and runs the steps. Nothing is sent: only log.db is written.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | Find the person the owner means: a linked person's name, or platform:handle | `peopleShow` { who } | one person card |
| 2 | Put them on the list with his reason in his words, or take them off | `peopleHate` { who, reason?, by } or `peopleUnhate` { who, by } | the tool says they are on the list (or off it) |
| 3 | Show the list when he asks | `peopleHated` {} | everyone on it, since when and why |
| 4 | Tell the owner | the reply to the owner | he knows they are gone from his lists, nothing is lost, and how to undo it |

## What to know

- Nothing is deleted: the list is events in log.db, and `log storage rebuild` gives the same list back.
- Someone on the list is left out of `inboxWaiting`, `log inbox waiting`, the overview's waiting list and the follow-ups, and `showBlocks` drops their `reachOut` cards and says so.
- A group or channel only drops out when they were the last one to speak there, so other people in it still show.
- Hating one account covers every account linked to the same person. Link accounts first with `peopleLink` if they aren't linked yet.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [People across platforms](https://github.com/matthewdonsemail-lab/log/blob/main/docs/specs/people.md) · [Ignoring a server or a chat](../log-inbox-ignore-server/SKILL.md)
