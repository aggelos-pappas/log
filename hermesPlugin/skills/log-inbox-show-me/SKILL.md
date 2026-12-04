---
name: log-inbox-show-me
description: "Showing it as a view: generative UI in the chat. A log play (docs/useCases/inbox/showMe.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Showing it as a view: generative UI in the chat"
---

# Showing it as a view: generative UI in the chat

This is the log play `inbox/showMe`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/showMe" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
