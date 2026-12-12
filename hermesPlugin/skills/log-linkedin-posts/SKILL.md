---
name: log-linkedin-posts
description: "Posting on LinkedIn, liking or reposting, and taking a post down. A log play (docs/useCases/linkedin/posts.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Posting on LinkedIn, liking or reposting, and taking a post down"
---

# Posting on LinkedIn, liking or reposting, and taking a post down

This is the log play `linkedin/posts`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "linkedin/posts" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
