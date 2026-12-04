---
name: log-twitter-affiliate-marketing
description: "Affiliate marketing through your DMs. A log play (docs/useCases/twitter/affiliateMarketing.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Affiliate marketing through your DMs"
---

# Affiliate marketing through your DMs

This is the log play `twitter/affiliateMarketing`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "twitter/affiliateMarketing" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
