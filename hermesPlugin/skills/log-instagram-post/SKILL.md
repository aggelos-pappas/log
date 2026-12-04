---
name: log-instagram-post
description: "Posting a video as an Instagram Reel. A log play (docs/useCases/instagram/post.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Posting a video as an Instagram Reel"
---

# Posting a video as an Instagram Reel

This is the log play `instagram/post`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "instagram/post" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
