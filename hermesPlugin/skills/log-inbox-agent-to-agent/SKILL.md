---
name: log-inbox-agent-to-agent
description: "Agent to agent: probe another agent and turn its findings into issues. A log play (docs/useCases/inbox/agentToAgent.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Agent to agent: probe another agent and turn its findings into issues"
---

# Agent to agent: probe another agent and turn its findings into issues

This is the log play `inbox/agentToAgent`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/agentToAgent" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
