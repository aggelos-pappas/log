---
name: log-discord-server-search
description: "Finding a conversation in a Discord server. A log play (docs/useCases/discord/serverSearch.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Finding a conversation in a Discord server"
---

# Finding a conversation in a Discord server

This is the log play `discord/serverSearch`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/serverSearch" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
