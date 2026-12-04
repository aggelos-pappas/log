---
name: log-discord-server-reply
description: "Replying in a Discord server channel. A log play (docs/useCases/discord/serverReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Replying in a Discord server channel"
---

# Replying in a Discord server channel

This is the log play `discord/serverReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/serverReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
