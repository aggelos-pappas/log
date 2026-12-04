---
name: log-people-describe
description: "Describing people from their bios. A log play (docs/useCases/people/describe.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Describing people from their bios"
---

# Describing people from their bios

This is the log play `people/describe`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "people/describe" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
