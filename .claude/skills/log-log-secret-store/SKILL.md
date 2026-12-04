---
name: log-log-secret-store
description: "Secret store status. A log play (docs/useCases/log/secretStore.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Secret store status"
---

# Secret store status

This is the log play `log/secretStore`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/secretStore" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
