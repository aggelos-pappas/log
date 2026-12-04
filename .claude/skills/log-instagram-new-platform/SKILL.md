---
name: log-instagram-new-platform
description: "Bringing a new platform up, then vendoring its client. A log play (docs/useCases/instagram/newPlatform.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Bringing a new platform up, then vendoring its client"
---

# Bringing a new platform up, then vendoring its client

This is the log play `instagram/newPlatform`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "instagram/newPlatform" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
