---
title: "Gmail"
---

# Gmail

What `log new platform gmail` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

## The account's session

### REQ-GMAIL-01: The account is found on its own platform's row and gated

An account is found in socialAccounts by its platform, GMAIL, and checked by the platform's gate before its engine runs.

Checked by: code and SubQ

### REQ-GMAIL-02: The engine runs the account through the shared platform kit

Every Gmail call goes through `python/gmailApi/engine.py` on the shared platform kit, with the account's own governor, never a script of its own.

Checked by: code and SubQ

### REQ-GMAIL-03: Gmail's own answer is what gets recorded

`log gmail session check` sends nothing, and writes Gmail's own answer to the account's sessionState. Refreshed cookies for .google.com are merged back into the row.

Checked by: code and SubQ

## Email

### REQ-GMAIL-05: Reading leaves Gmail as it was

`log gmail list` and `log gmail read` call only Gmail's own list (`bv`) and thread (`fd`) requests through `vendor/workingGmail`, so nothing is marked read.

Checked by: code and SubQ

### REQ-GMAIL-06: Nothing goes out without a yes

`log gmail send`, `reply` and `change` are dry runs unless `--live` with `--approvedBy`. A send passes the AI artifact check, the voice gate (unless the owner said to send it anyway, `--overGate`) and the conversation's claim first. The email is saved as a draft, then that same draft is sent. Gmail's code 0 is the only success, and nothing is retried.

Checked by: code and SubQ

## Wiring

### REQ-GMAIL-04: The platform is wired into the CLI and the direct-API routes

gmail is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ

## Related

- Up: [All specs](README.md)
- [Gmail platform](../platforms/gmail/README.md) · [Gmail guide](../guides/gmail.md)
- Across: [YouTube spec](youtube.md) · [Fiverr spec](fiverr.md)
