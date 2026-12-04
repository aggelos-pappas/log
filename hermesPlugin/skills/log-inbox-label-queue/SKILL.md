---
name: log-inbox-label-queue
description: "Teaching log who your people are. A log play (docs/useCases/inbox/labelQueue.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Teaching log who your people are"
---

# Teaching log who your people are

This is the log play `inbox/labelQueue`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/labelQueue" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
