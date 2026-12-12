---
name: log-telegram-dm-reply
description: "Reading and answering a Telegram message. A log play (docs/useCases/telegram/dmReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading and answering a Telegram message"
---

# Reading and answering a Telegram message

This is the log play `telegram/dmReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "telegram/dmReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
