---
name: log-instagram-dm-reply
description: "Reading and answering an Instagram DM. A log play (docs/useCases/instagram/dmReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading and answering an Instagram DM"
---

# Reading and answering an Instagram DM

This is the log play `instagram/dmReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "instagram/dmReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
