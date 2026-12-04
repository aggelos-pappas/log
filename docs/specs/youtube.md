---
title: "YouTube"
---

# YouTube

What `log new platform youtube` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

## The account's session

### REQ-YOUTUBE-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, YOUTUBE, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-YOUTUBE-02: The engine runs the account through the shared platform kit

Every YouTube call goes through `python/youtubeApi/engine.py` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-YOUTUBE-03: YouTube's own answer is what gets recorded

`log youtube session check` sends nothing, and writes YouTube's own answer to the account's sessionState. Refreshed cookies for .youtube.com are merged back into the row.

Checked by: code and SubQ

## Wiring

### REQ-YOUTUBE-04: The platform is wired into the CLI and the direct-API routes

youtube is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ
