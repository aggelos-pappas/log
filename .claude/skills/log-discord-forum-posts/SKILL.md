---
name: log-discord-forum-posts
description: "Going through a Discord forum for posts worth answering. A log play (docs/useCases/discord/forumPosts.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Going through a Discord forum for posts worth answering"
---

# Going through a Discord forum for posts worth answering

This is the log play `discord/forumPosts`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "discord/forumPosts" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
