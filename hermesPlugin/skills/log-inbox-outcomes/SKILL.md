---
name: log-inbox-outcomes
description: "Do people answer what log sends?. A log play (docs/useCases/inbox/outcomes.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Do people answer what log sends?"
---

# Do people answer what log sends?

This is the log play `inbox/outcomes`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/outcomes" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
