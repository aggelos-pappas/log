---
title: "Fiverr"
---

# Fiverr

What `log new platform fiverr` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

## The account's session

### REQ-FIVERR-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, FIVERR, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-FIVERR-02: The engine runs the account through the shared platform kit

Every Fiverr call goes through `python/fiverrApi/engine.py` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-FIVERR-03: Fiverr's own answer is what gets recorded

`log fiverr session check` sends nothing, and writes Fiverr's own answer to the account's sessionState. Refreshed cookies for .fiverr.com are merged back into the row.

Checked by: code and SubQ

## Wiring

### REQ-FIVERR-04: The platform is wired into the CLI and the direct-API routes

fiverr is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ

## Related

- Up: [All specs](README.md)
- [Fiverr platform](../platforms/fiverr/README.md) · [Fiverr guide](../guides/fiverr.md)
- Across: [YouTube spec](youtube.md)
