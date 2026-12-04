---
name: log-facebook-groups
description: "Listening to local Facebook groups. A log play (docs/useCases/facebook/groups.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Listening to local Facebook groups"
---

# Listening to local Facebook groups

This is the log play `facebook/groups`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "facebook/groups" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
