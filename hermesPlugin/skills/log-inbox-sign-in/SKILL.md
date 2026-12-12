---
name: log-inbox-sign-in
description: "Signing an account in: checking it, then the live browser. A log play (docs/useCases/inbox/signIn.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Signing an account in: checking it, then the live browser"
---

# Signing an account in: checking it, then the live browser

This is the log play `inbox/signIn`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/signIn" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
