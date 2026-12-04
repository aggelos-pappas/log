---
name: log-twitter-engager-dms
description: "DMing the people who liked or reposted your post. A log play (docs/useCases/twitter/engagerDms.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "DMing the people who liked or reposted your post"
---

# DMing the people who liked or reposted your post

This is the log play `twitter/engagerDms`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/engagerDms" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
