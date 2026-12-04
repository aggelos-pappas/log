---
name: log-twitter-niche-map-region
description: "A new region of the niche map, then outbound to it. A log play (docs/useCases/twitter/nicheMapRegion.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "A new region of the niche map, then outbound to it"
---

# A new region of the niche map, then outbound to it

This is the log play `twitter/nicheMapRegion`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/nicheMapRegion" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
