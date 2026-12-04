---
name: log-network-who-to-talk-to
description: "Who to talk to next. A log play (docs/useCases/network/whoToTalkTo.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Who to talk to next"
---

# Who to talk to next

This is the log play `network/whoToTalkTo`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "network/whoToTalkTo" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
