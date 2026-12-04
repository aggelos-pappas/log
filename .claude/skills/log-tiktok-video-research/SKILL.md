---
name: log-tiktok-video-research
description: "Researching public TikTok videos. A log play (docs/useCases/tiktok/videoResearch.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Researching public TikTok videos"
---

# Researching public TikTok videos

This is the log play `tiktok/videoResearch`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "tiktok/videoResearch" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
