---
name: log-youtube-delete
description: "Deleting a video on YouTube. A log play (docs/useCases/youtube/delete.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Deleting a video on YouTube"
---

# Deleting a video on YouTube

This is the log play `youtube/delete`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "youtube/delete" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
