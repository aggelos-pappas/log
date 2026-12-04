---
name: log-log-update-log
description: "Update log. A log play (docs/useCases/log/updateLog.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Update log"
---

# Update log

This is the log play `log/updateLog`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/updateLog" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
