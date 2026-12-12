---
name: log-web-competitor-traffic
description: "Competitor traffic: finding how to rank on your competitors' names. A log play (docs/useCases/web/competitorTraffic.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Competitor traffic: finding how to rank on your competitors' names"
---

# Competitor traffic: finding how to rank on your competitors' names

This is the log play `web/competitorTraffic`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "web/competitorTraffic" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
