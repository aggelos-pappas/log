---
name: log-gmail-email-reply
description: "Reading and answering an email. A log play (docs/useCases/gmail/emailReply.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Reading and answering an email"
---

# Reading and answering an email

This is the log play `gmail/emailReply`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "gmail/emailReply" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
