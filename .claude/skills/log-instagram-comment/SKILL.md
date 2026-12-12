---
name: log-instagram-comment
description: "Commenting on Instagram. A log play (docs/useCases/instagram/comment.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Commenting on Instagram"
---

# Commenting on Instagram

This is the log play `instagram/comment`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "instagram/comment" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
