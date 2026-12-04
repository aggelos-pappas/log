---
name: log-inbox-boss-maxxing
description: "Bossmaxxing: giving out tasks to the team. A log play (docs/useCases/inbox/bossMaxxing.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Bossmaxxing: giving out tasks to the team"
---

# Bossmaxxing: giving out tasks to the team

This is the log play `inbox/bossMaxxing`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/bossMaxxing" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
