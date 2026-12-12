---
name: log-discord-cold-outbound
description: "First DMs from a Discord channel. A log play (docs/useCases/discord/coldOutbound.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "First DMs from a Discord channel"
---

# First DMs from a Discord channel

This is the log play `discord/coldOutbound`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/coldOutbound" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
