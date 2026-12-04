---
name: log-twitter-collab-maxxing
description: "Collab maxxing: turn open conversations into collabs. A log play (docs/useCases/twitter/collabMaxxing.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Collab maxxing: turn open conversations into collabs"
---

# Collab maxxing: turn open conversations into collabs

This is the log play `twitter/collabMaxxing`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/collabMaxxing" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
