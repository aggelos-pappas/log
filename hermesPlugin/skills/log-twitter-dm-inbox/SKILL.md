---
name: log-twitter-dm-inbox
description: "Reading the DM inbox: who is waiting on you. A log play (docs/useCases/twitter/dmInbox.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading the DM inbox: who is waiting on you"
---

# Reading the DM inbox: who is waiting on you

This is the log play `twitter/dmInbox`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/dmInbox" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
