---
name: log-telegram-log-mention
description: "@log from Telegram. A log play (docs/useCases/telegram/logMention.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "@log from Telegram"
---

# @log from Telegram

This is the log play `telegram/logMention`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "telegram/logMention" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
