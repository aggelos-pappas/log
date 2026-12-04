---
name: log-twitter-engagement-replies
description: "Answering the people who engaged with your posts. A log play (docs/useCases/twitter/engagementReplies.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Answering the people who engaged with your posts"
---

# Answering the people who engaged with your posts

This is the log play `twitter/engagementReplies`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/engagementReplies" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
