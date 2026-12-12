---
name: log-telegram-leave-group
description: "Reading Telegram chats and leaving a group. A log play (docs/useCases/telegram/leaveGroup.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading Telegram chats and leaving a group"
---

# Reading Telegram chats and leaving a group

This is the log play `telegram/leaveGroup`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "telegram/leaveGroup" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
