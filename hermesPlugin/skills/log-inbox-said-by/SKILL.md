---
name: log-inbox-said-by
description: "Someone's messages on every platform, found by name, newest first. A log play (docs/useCases/inbox/saidBy.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Someone's messages on every platform, found by name, newest first"
---

# Someone's messages on every platform, found by name, newest first

This is the log play `inbox/saidBy`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/saidBy" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
