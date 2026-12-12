---
name: log-telegram-leave-group
description: "Reading Telegram chats and leaving a group. A log play (docs/useCases/telegram/leaveGroup.md): List the account's Telegram chats, read one, and leave a group or channel the owner names, on the account's own session and governor, with no browser."
when_to_use: "Use when the owner asks for this, in words like: \"read my telegram chats\", \"what's in <group> on telegram\", \"leave <group> on telegram\", \"get me out of that telegram group\""
metadata:
  summary: "Reading Telegram chats and leaving a group"
---

# Reading Telegram chats and leaving a group

This is the log play `telegram/leaveGroup`. Before anything else, call the log MCP tool `getGuide({ useCase: "telegram/leaveGroup" })`: it returns this page and makes it the session's play, so every log tool's answer says which step you are on and a send with no play loaded is refused (rules 157, 158). Then follow the steps in order.

Draft every message from that person's own thread and the owner's real replies (`voice` with no text, `search`), never from memory, and never send two that read alike (`sameAsSent`).

List the account's Telegram chats, read one, and leave a group or channel the owner names, on the account's own session and governor, with no browser.

How the owner asks for it: "read my telegram chats", "what's in <group> on telegram", "leave <group> on telegram", "get me out of that telegram group"

## Run it from a fresh context

Say: **"go on docs/useCases/telegram/leaveGroup.md for <group>"**. The agent reads this page and runs the steps.

## The steps


| # | Step | Tool | Done when |
| --- | --- | --- | --- |
| 0 | The session still works | `telegramSessionCheck` { account } | `loggedIn`, Telegram's own answer |
| 1 | List the chats, newest first | `telegramChats` { account, limit } | the group is in the list, with its id (`channel:…` or `chat:…`) |
| 2 | Read it, to be sure it is the one the owner means | `telegramRead` { account, chat, limit } | its latest messages, oldest first |
| 3 | Dry run the leave | `telegramGroupLeave` { account, chat } | it names the one chat and the method it would send |
| 4 | Leave it | `telegramGroupLeaveLive` { account, chat, approvedBy: "<owner>", confirmLive: true } | Telegram's answer, and the read-back says `left: true` |
| 5 | Tell the owner what was left and what Telegram answered | the reply to the owner | the chat's title, the answer's constructor and the read-back |
| 6 | Only when the owner asks to join one: join it by @username or invite link | `telegramGroupJoin` { account, chat }, then `telegramGroupJoinLive` { account, chat, approvedBy: "<owner>", confirmLive: true } | Telegram's answer to the join |
| 7 | Only when the owner asks for something no command covers: find its method and send it | `telegramApiMethods` { search }, then `telegramApiCall` { account, method, params } for a read or `telegramApiCallLive` { account, method, params, approvedBy: "<owner>", confirmLive: true } for one that acts | Telegram's answer to the method |

Anything else Telegram Web A can do is in `telegramApiMethods`: each method with the command that runs it, or `telegramApiCall` for a read and `telegramApiCallLive` for one that acts.

## What the runs taught

- **Give the chat by its id once it is found.** A title is matched against the account's newest 500 chats, and more than one match refuses with the candidates (rule 79); the id from step 1 never does.
- **Leaving is confirmed by reading the chat back.** Telegram's answer to the leave is a set of updates; the step is done only when `channels.getChannels` (or `messages.getChats` for a basic group) lists the account as left. The request, the answer and the read-back are kept in the account's private state folder.

## Related

- Up: [All use cases](https://github.com/matthewdonsemail-lab/log/blob/main/docs/useCases/README.md)
- [Telegram platform](https://github.com/matthewdonsemail-lab/log/blob/main/docs/platforms/telegram/README.md) · [Telegram guide](https://github.com/matthewdonsemail-lab/log/blob/main/docs/guides/telegram.md)
