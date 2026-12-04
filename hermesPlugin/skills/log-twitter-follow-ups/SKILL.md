---
name: log-twitter-follow-ups
description: "Following up in your own voice. A log play (docs/useCases/twitter/followUps.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Following up in your own voice"
---

# Following up in your own voice

This is the log play `twitter/followUps`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/followUps" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
