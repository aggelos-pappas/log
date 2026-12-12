---
name: log-tiktok-post
description: "Posting a video on TikTok, and deleting it. A log play (docs/useCases/tiktok/post.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Posting a video on TikTok, and deleting it"
---

# Posting a video on TikTok, and deleting it

This is the log play `tiktok/post`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "tiktok/post" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
