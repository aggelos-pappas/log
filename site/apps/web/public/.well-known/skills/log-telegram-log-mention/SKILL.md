---
name: log-telegram-log-mention
description: "@log from Telegram. A log play (docs/useCases/telegram/logMention.md): The owner writes `@log` and what he wants in a Telegram chat, and the session in front of him does it, the same way an @log on X, Discord, Slack or Instagram does."
when_to_use: "Use when the owner asks for this, in words like: \"make @log work on telegram\", \"why didn't my telegram @log start anything\", \"watch my telegram\""
metadata:
  summary: "@log from Telegram"
---

# @log from Telegram

This is the log play `telegram/logMention`. Before anything else, call the log MCP tool `getGuide({ useCase: "telegram/logMention" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

The owner writes `@log` and what he wants in a Telegram chat, and the session in front of him does it, the same way an @log on X, Discord, Slack or Instagram does.

How the owner asks for it: "make @log work on telegram", "why didn't my telegram @log start anything", "watch my telegram"

## Run it from a fresh context

Say: **"go on docs/useCases/telegram/logMention.md"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The session still works | `telegramSessionCheck` { account } | `loggedIn`, Telegram's own answer |
| 1 | The account's one live watcher is running | `telegramWatch` { account } (the inbox hook starts it and keeps it running; a second one attaches) | the watcher is live, or it says it attached to the one owner |
| 2 | The owner writes `@log <what to do>` in any Telegram chat | the owner, in his own Telegram | his message is in log.db as his own (`ownMessage`, source `live`) |
| 3 | The @log reaches the session in focus | the inbox hook (`>>> THE OWNER MENTIONED LOG`), routed like every platform ([inbox/logMention](../log-inbox-log-mention/SKILL.md)) | the session does what he asked and reports back |

## What the runs taught

- **Only the owner's own messages count.** The @log scan reads only messages Telegram marks as sent by the account, so nobody else in a group can start a session.
- **Only the chats he is active in are taken in.** Other people's messages are kept only in chats the owner wrote in during the last 14 days; the rest of his chats are left alone.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Telegram events](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/telegram/events/README.md) · [Telegram guide](https://github.com/matthewdonsemail-lab/log/blob/main/docs/guides/telegram.md)
