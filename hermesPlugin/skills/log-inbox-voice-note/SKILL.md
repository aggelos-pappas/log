---
name: log-inbox-voice-note
description: "Sending a voice note. A log play (docs/useCases/inbox/voiceNote.md), picked by log's router: getGuide({ ask }) loads it."
metadata:
  summary: "Sending a voice note"
---

# Sending a voice note

This is the log play `inbox/voiceNote`. The router picks plays: pass the owner's words to the log MCP tool `getGuide({ ask })`, or load this one by name with `getGuide({ useCase: "inbox/voiceNote" })`. The full page comes back from that call and becomes the session's play (rules 157, 158).
