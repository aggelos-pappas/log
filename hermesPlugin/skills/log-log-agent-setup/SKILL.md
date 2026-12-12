---
name: log-log-agent-setup
description: "Set up log in one pass. A log play (docs/useCases/log/agentSetup.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Set up log in one pass"
---

# Set up log in one pass

This is the log play `log/agentSetup`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/agentSetup" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
