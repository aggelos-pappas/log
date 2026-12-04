---
name: log-log-tool-health
description: "Tool health. A log play (docs/useCases/log/toolHealth.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Tool health"
---

# Tool health

This is the log play `log/toolHealth`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/toolHealth" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
