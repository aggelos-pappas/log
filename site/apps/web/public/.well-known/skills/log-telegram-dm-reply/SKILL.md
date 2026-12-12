---
name: log-telegram-dm-reply
description: "Reading and answering a Telegram message. A log play (docs/useCases/telegram/dmReply.md): Read what someone wrote to the account on Telegram, in a DM or a group where they mentioned or replied to it, and answer it in the owner's voice, on the account's own session, with no browser."
when_to_use: "Use when the owner asks for this, in words like: \"reply to <someone> on telegram\", \"what did <someone> say on telegram\", \"who mentioned me on telegram\", \"answer that telegram message\""
metadata:
  summary: "Reading and answering a Telegram message"
---

# Reading and answering a Telegram message

This is the log play `telegram/dmReply`. Before anything else, call the log MCP tool `getGuide({ useCase: "telegram/dmReply" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

Read what someone wrote to the account on Telegram, in a DM or a group where they mentioned or replied to it, and answer it in the owner's voice, on the account's own session, with no browser.

How the owner asks for it: "reply to <someone> on telegram", "what did <someone> say on telegram", "who mentioned me on telegram", "answer that telegram message"

## Run it from a fresh context

Say: **"go on docs/useCases/telegram/dmReply.md for <someone>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The account's live watcher is running, so new messages and the owner's own arrive by themselves | `telegramWatch` { account } (the inbox hook keeps it open; a second one attaches) | `>>> NEW TELEGRAM MESSAGE` lines arrive, or it says it attached to the one owner |
| 1 | Find the chat | `telegramChats` { account } | the chat's id (`user:…`, `chat:…` or `channel:…`) |
| 2 | Read the chat | `telegramRead` { account, chat, limit } | their latest message and what came before it, from log.db once the watcher keeps it current |
| 3 | Pull how the owner writes to them, then draft only from facts the owner gave | `voice` { to, with, context } (no text) | a draft that answers what they said |
| 4 | Gate the draft | `voice` { to, with, context, text } | it passes |
| 5 | Dry run the send | `telegramSend` { account, chat, text } | it names the chat and how it splits |
| 6 | Send it, one message per line | `telegramSendLive` { account, chat, text, approvedBy: "<owner>", confirmLive: true } | Telegram answers each line with its message id |
| 7 | Tell the owner what they said and what went out | the reply to the owner | both quoted with their times |

## What the runs taught

- **Group chatter doesn't wake a session.** Only a DM, or a group message Telegram flags as mentioning or replying to the account, comes in as `>>> NEW TELEGRAM MESSAGE`. The rest of a group is kept in log.db, so `telegramRead` still has it.
- **An @log the owner writes in Telegram works like everywhere else.** His own messages are kept live, and the shared @log scan routes them to the session in focus.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Telegram events](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/telegram/events/README.md) · [Telegram guide](https://github.com/matthewdonsemail-lab/log/blob/main/docs/guides/telegram.md)
