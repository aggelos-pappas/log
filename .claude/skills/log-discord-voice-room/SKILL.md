---
name: log-discord-voice-room
description: "Sitting in a Discord voice channel and hearing what is said. A log play (docs/useCases/discord/voiceRoom.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Sitting in a Discord voice channel and hearing what is said"
---

# Sitting in a Discord voice channel and hearing what is said

This is the log play `discord/voiceRoom`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/voiceRoom" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
