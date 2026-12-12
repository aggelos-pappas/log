# @log goes to the session in front of you

When the owner writes @log in any chat (an X DM or reply, a Discord DM or channel, Slack, Instagram), log turns it into a job for one agent session. The job goes to the session in front of him: the window in focus on his computer, and in that app the session he last wrote in. With more than one live session, a small window asks him which one takes it, with the focused one first; it goes there by itself after a few seconds if he doesn't pick.

How the owner asks for it: "where does my @log go", "which sessions can take an @log", "send @log to the one I'm looking at"

## How it routes

- **Live sessions.** A session joins the list each time its prompt hook runs or its push loop wakes (Claude Code's Monitor, the Hermes and opencode plugins, Antigravity's push process). A session with a push loop gets the job straight away; one without it gets it on its next prompt. In Claude Code the push loop re-arms itself every 28 minutes, and a session whose push stopped is told to start it again on every turn and can't end its turn until it does ([Live inbox](../../liveInbox.md)); `inboxSessions` shows each session's push as pushing, re-arming, down or none yet.
- **In focus.** On Windows log reads the window in front and its process tree. A session whose process sits under that window, or whose app it is (Antigravity, Cursor, Claude), is in focus. Several in one app: the one written in last.
- **Nothing of log's in front** (a browser, Discord): the session that already has this chat, else the one written in last.
- **The pick window.** `mentionPick` in log's settings, or `LOG_MENTION_PICK`: `ask` (the default) opens the window when more than one session is live; `focus` sends it straight to the focused one. `mentionPickSeconds` / `LOG_MENTION_PICK_SECONDS` sets how long the window waits (12 s by default).
- Each mention is routed once; only the chosen session reads it, so two sessions never do the same job.

## Run it from a fresh context

Say: **"go on docs/useCases/inbox/logMention.md"**. The agent reads this page and runs the steps.

## The steps

<!-- stepsDiagram: written by `bun run docs:build` from the steps table below, not edited by hand -->
```mermaid
flowchart TD
  s0["1. List the live sessions, which window is in focus and where the…<br/><i>inboxSessions</i>"]
  s1["2. Tell the owner where his next @log goes and how to change it<br/><i>the reply to the owner</i>"]
  s0 --> s1
```
<!-- /stepsDiagram -->

| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 1 | List the live sessions, which window is in focus and where the next @log would go | `inboxSessions` { json: true } | each session with its app, folder and last words, and the one marked next |
| 2 | Tell the owner where his next @log goes and how to change it | the reply to the owner | he knows which session takes it, and whether the pick window opens |

## Related

- Up: [All use cases](../README.md)
- [Quieting the live push](quietPush.md) · [Live inbox](../../liveInbox.md)
