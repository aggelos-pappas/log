---
name: log-network-relationship-machine
description: "Relationship state machine. A log play (docs/useCases/network/relationshipMachine.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Relationship state machine"
---

# Relationship state machine

This is the log play `network/relationshipMachine`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "network/relationshipMachine" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
