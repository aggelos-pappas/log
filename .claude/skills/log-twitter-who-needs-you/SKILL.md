---
name: log-twitter-who-needs-you
description: "Finding who needs something from you, or who matters. A log play (docs/useCases/twitter/whoNeedsYou.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Finding who needs something from you, or who matters"
---

# Finding who needs something from you, or who matters

This is the log play `twitter/whoNeedsYou`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/whoNeedsYou" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
