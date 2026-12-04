---
name: log-twitter-notifications
description: "Seeing who engaged with your posts. A log play (docs/useCases/twitter/notifications.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Seeing who engaged with your posts"
---

# Seeing who engaged with your posts

This is the log play `twitter/notifications`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/notifications" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
