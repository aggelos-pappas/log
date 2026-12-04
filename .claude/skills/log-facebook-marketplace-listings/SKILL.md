---
name: log-facebook-marketplace-listings
description: "From accounts to live Marketplace listings. A log play (docs/useCases/facebook/marketplaceListings.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "From accounts to live Marketplace listings"
---

# From accounts to live Marketplace listings

This is the log play `facebook/marketplaceListings`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "facebook/marketplaceListings" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
