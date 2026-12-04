---
name: log-twitter-reply-guy-funnel
description: "Reply guy, then the DM, then the ask. A log play (docs/useCases/twitter/replyGuyFunnel.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reply guy, then the DM, then the ask"
---

# Reply guy, then the DM, then the ask

This is the log play `twitter/replyGuyFunnel`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/replyGuyFunnel" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
