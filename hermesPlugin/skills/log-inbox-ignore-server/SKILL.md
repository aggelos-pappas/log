---
name: log-inbox-ignore-server
description: "Ignoring a server or a chat. A log play (docs/useCases/inbox/ignoreServer.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Ignoring a server or a chat"
---

# Ignoring a server or a chat

This is the log play `inbox/ignoreServer`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/ignoreServer" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
