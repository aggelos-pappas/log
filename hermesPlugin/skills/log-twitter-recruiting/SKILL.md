---
name: log-twitter-recruiting
description: "Recruiting on X with a reply queue. A log play (docs/useCases/twitter/recruiting.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Recruiting on X with a reply queue"
---

# Recruiting on X with a reply queue

This is the log play `twitter/recruiting`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/recruiting" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
