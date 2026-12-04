---
name: log-twitter-manager-maxxing
description: "Manager maxxing: the managers of the biggest Kick streamers. A log play (docs/useCases/twitter/managerMaxxing.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Manager maxxing: the managers of the biggest Kick streamers"
---

# Manager maxxing: the managers of the biggest Kick streamers

This is the log play `twitter/managerMaxxing`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/managerMaxxing" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
