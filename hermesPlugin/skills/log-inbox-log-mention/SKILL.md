---
name: log-inbox-log-mention
description: "@log goes to the session in front of you. A log play (docs/useCases/inbox/logMention.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "@log goes to the session in front of you"
---

# @log goes to the session in front of you

This is the log play `inbox/logMention`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/logMention" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
