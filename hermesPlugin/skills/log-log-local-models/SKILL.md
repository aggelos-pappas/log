---
name: log-log-local-models
description: "Local models. A log play (docs/useCases/log/localModels.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Local models"
---

# Local models

This is the log play `log/localModels`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/localModels" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
