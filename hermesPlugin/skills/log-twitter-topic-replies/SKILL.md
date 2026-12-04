---
name: log-twitter-topic-replies
description: "Replying to everyone posting about one topic. A log play (docs/useCases/twitter/topicReplies.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Replying to everyone posting about one topic"
---

# Replying to everyone posting about one topic

This is the log play `twitter/topicReplies`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/topicReplies" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
