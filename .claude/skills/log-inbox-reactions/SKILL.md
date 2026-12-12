---
name: log-inbox-reactions
description: "Reacting to a message. A log play (docs/useCases/inbox/reactions.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reacting to a message"
---

# Reacting to a message

This is the log play `inbox/reactions`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/reactions" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
