---
name: log-inbox-triage
description: "Triage: scoping someone's job and handing it to whoever does it. A log play (docs/useCases/inbox/triage.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Triage: scoping someone's job and handing it to whoever does it"
---

# Triage: scoping someone's job and handing it to whoever does it

This is the log play `inbox/triage`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/triage" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
