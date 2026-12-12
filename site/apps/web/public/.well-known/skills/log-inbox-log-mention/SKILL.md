---
name: log-inbox-log-mention
description: "@log goes to the session in front of you. A log play (docs/useCases/inbox/logMention.md): When the owner writes @log in any chat (an X DM or reply, a Discord DM or channel, Slack, Instagram), log turns it into a job for one agent session. The job goes to the session in front of him: the window in focus on his computer, and in that app the session he last wrote in. With more than one live session, a small window asks him which one takes it, with the focused one first; it goes there by itself after a few seconds if he doesn't pick."
when_to_use: "Use when the owner asks for this, in words like: \"where does my @log go\", \"which sessions can take an @log\", \"send @log to the one I'm looking at\""
metadata:
  summary: "@log goes to the session in front of you"
---

# @log goes to the session in front of you

This is the log play `inbox/logMention`. Before anything else, call the log MCP tool `getGuide({ useCase: "inbox/logMention" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

When the owner writes @log in any chat (an X DM or reply, a Discord DM or channel, Slack, Instagram), log turns it into a job for one agent session. The job goes to the session in front of him: the window in focus on his computer, and in that app the session he last wrote in. With more than one live session, a small window asks him which one takes it, with the focused one first; it goes there by itself after a few seconds if he doesn't pick.

How the owner asks for it: "where does my @log go", "which sessions can take an @log", "send @log to the one I'm looking at"

## How it routes

- **Live sessions.** A session joins the list each time its prompt hook runs or its push loop wakes (Claude Code's Monitor, the Hermes and opencode plugins, Antigravity's push process). A session with a push loop gets the job straight away; one without it gets it on its next prompt. In Claude Code the push loop re-arms itself every 28 minutes, and a session whose push stopped is told to start it again on every turn and can't end its turn until it does ([Live inbox](https://github.com/matthewdonsemail-lab/log/blob/main/docs/liveInbox.md)); `inboxSessions` shows each session's push as pushing, re-arming, down or none yet.
- **In focus.** On Windows log reads the window in front and its process tree. A session whose process sits under that window, or whose app it is (Antigravity, Cursor, Claude), is in focus. Several in one app: the one written in last.
- **Nothing of log's in front** (a browser, Discord): the session that already has this chat, else the one written in last.
- **The pick window.** `mentionPick` in log's settings, or `LOG_MENTION_PICK`: `ask` (the default) opens the window when more than one session is live; `focus` sends it straight to the focused one. `mentionPickSeconds` / `LOG_MENTION_PICK_SECONDS` sets how long the window waits (12 s by default).
- Each mention is routed once; only the chosen session reads it, so two sessions never do the same job.

## Run it from a fresh context

Say: **"go on docs/useCases/inbox/logMention.md"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | List the live sessions, which window is in focus and where the next @log would go | `inboxSessions` { json: true } | each session with its app, folder and last words, and the one marked next |
| 2 | Tell the owner where his next @log goes and how to change it | the reply to the owner | he knows which session takes it, and whether the pick window opens |

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Quieting the live push](../log-inbox-quiet-push/SKILL.md) · [Live inbox](https://github.com/matthewdonsemail-lab/log/blob/main/docs/liveInbox.md)
