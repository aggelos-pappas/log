---
name: log-inbox-scope-ajob
description: "Scoping a job out of someone in a DM. A log play (docs/useCases/inbox/scopeAJob.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Scoping a job out of someone in a DM"
---

# Scoping a job out of someone in a DM

This is the log play `inbox/scopeAJob`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/scopeAJob" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
