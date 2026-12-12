---
name: log-people-hate-list
description: "The hate list. A log play (docs/useCases/people/hateList.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "The hate list"
---

# The hate list

This is the log play `people/hateList`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "people/hateList" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
