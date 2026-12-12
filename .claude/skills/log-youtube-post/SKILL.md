---
name: log-youtube-post
description: "Posting a video on YouTube. A log play (docs/useCases/youtube/post.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Posting a video on YouTube"
---

# Posting a video on YouTube

This is the log play `youtube/post`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "youtube/post" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
