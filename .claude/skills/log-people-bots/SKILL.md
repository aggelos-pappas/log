---
name: log-people-bots
description: "Bots. A log play (docs/useCases/people/bots.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Bots"
---

# Bots

This is the log play `people/bots`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "people/bots" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
