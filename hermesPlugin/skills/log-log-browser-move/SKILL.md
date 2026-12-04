---
name: log-log-browser-move
description: "Moving accounts to another browser. A log play (docs/useCases/log/browserMove.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Moving accounts to another browser"
---

# Moving accounts to another browser

This is the log play `log/browserMove`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/browserMove" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
