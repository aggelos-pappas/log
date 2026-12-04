---
name: log-twitter-get-the-action
description: "Getting people to do the thing: retweet, like, try it. A log play (docs/useCases/twitter/getTheAction.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Getting people to do the thing: retweet, like, try it"
---

# Getting people to do the thing: retweet, like, try it

This is the log play `twitter/getTheAction`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/getTheAction" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
