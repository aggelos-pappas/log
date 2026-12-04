---
name: log-linkedin-network
description: "Growing a LinkedIn network, and reading and answering its inbox. A log play (docs/useCases/linkedin/network.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Growing a LinkedIn network, and reading and answering its inbox"
---

# Growing a LinkedIn network, and reading and answering its inbox

This is the log play `linkedin/network`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "linkedin/network" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
