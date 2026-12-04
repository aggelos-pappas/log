---
name: log-inbox-warm-people
description: "Working the warm people in your dms. A log play (docs/useCases/inbox/warmPeople.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Working the warm people in your dms"
---

# Working the warm people in your dms

This is the log play `inbox/warmPeople`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/warmPeople" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
