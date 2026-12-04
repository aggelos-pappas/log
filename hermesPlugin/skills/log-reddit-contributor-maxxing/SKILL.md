---
name: log-reddit-contributor-maxxing
description: "Contributor maxxing: builders by what they share. A log play (docs/useCases/reddit/contributorMaxxing.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Contributor maxxing: builders by what they share"
---

# Contributor maxxing: builders by what they share

This is the log play `reddit/contributorMaxxing`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "reddit/contributorMaxxing" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
