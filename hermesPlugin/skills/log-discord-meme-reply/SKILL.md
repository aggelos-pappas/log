---
name: log-discord-meme-reply
description: "Replying with a meme in a Discord chat. A log play (docs/useCases/discord/memeReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Replying with a meme in a Discord chat"
---

# Replying with a meme in a Discord chat

This is the log play `discord/memeReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/memeReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
