---
name: log-people-facts
description: "Person facts. A log play (docs/useCases/people/facts.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Person facts"
---

# Person facts

This is the log play `people/facts`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "people/facts" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
