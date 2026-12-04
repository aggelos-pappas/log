---
name: log-slack-dm-reply
description: "Reading and answering a Slack DM. A log play (docs/useCases/slack/dmReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading and answering a Slack DM"
---

# Reading and answering a Slack DM

This is the log play `slack/dmReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "slack/dmReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
