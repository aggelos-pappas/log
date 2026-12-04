---
name: log-inbox-quiet-push
description: "Quieting the live push. A log play (docs/useCases/inbox/quietPush.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Quieting the live push"
---

# Quieting the live push

This is the log play `inbox/quietPush`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/quietPush" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
