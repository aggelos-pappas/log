---
name: log-log-tool-from-one-off
description: "Turning a hand-rolled one-off into a log tool. A log play (docs/useCases/log/toolFromOneOff.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Turning a hand-rolled one-off into a log tool"
---

# Turning a hand-rolled one-off into a log tool

This is the log play `log/toolFromOneOff`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "log/toolFromOneOff" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
