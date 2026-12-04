---
name: log-inbox-governor-reset
description: "Resetting an account's governor count. A log play (docs/useCases/inbox/governorReset.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Resetting an account's governor count"
---

# Resetting an account's governor count

This is the log play `inbox/governorReset`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/governorReset" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
