---
name: log-twitter-followers
description: "Checking who really follows you. A log play (docs/useCases/twitter/followers.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Checking who really follows you"
---

# Checking who really follows you

This is the log play `twitter/followers`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/followers" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
