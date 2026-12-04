---
name: log-discord-group-chat-read
description: "Reading a Discord group chat. A log play (docs/useCases/discord/groupChatRead.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading a Discord group chat"
---

# Reading a Discord group chat

This is the log play `discord/groupChatRead`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/groupChatRead" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
