---
name: log-discord-channel-reply
description: "Answering someone in a Discord DM or group DM. A log play (docs/useCases/discord/channelReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Answering someone in a Discord DM or group DM"
---

# Answering someone in a Discord DM or group DM

This is the log play `discord/channelReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/channelReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
