---
name: log-discord-away-rooms
description: "Setting the away switch and its rooms on Discord. A log play (docs/useCases/discord/awayRooms.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Setting the away switch and its rooms on Discord"
---

# Setting the away switch and its rooms on Discord

This is the log play `discord/awayRooms`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/awayRooms" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
