---
name: log-instagram-profile
description: "Changing an Instagram profile. A log play (docs/useCases/instagram/profile.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Changing an Instagram profile"
---

# Changing an Instagram profile

This is the log play `instagram/profile`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "instagram/profile" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
