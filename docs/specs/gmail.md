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

### REQ-GMAIL-07: New email reaches the owner live

`log gmail watch` is the account's one owner (rule 105), kept running by the inbox hook like every other platform's watch. Every 5 minutes it asks Gmail for the inbox and Sent, and reads only the conversations that changed, up to 20 in one request (`details`, `OPEN_AT_ONCE`), marking nothing read. One that Gmail leaves out of that answer, or answers only in part, is read by itself. Each request is counted by the account's governor. Email from a person goes to the inbox. Email from an automated address, or in Gmail's promotions, social, forums or updates tab where the owner has never written, is kept in log.db and wakes nobody. Drafts, spam and trash are left out. The first watch starts from now and brings in no older email.

Checked by: code and SubQ

### REQ-GMAIL-08: A gap is caught up from the saved position

The time of the newest email taken in is the account's saved position. After a drop or a restart, `catchUp` reads at most 4 pages of 50 conversations changed since then, and says so when there were more. Each look goes back 10 minutes further than the position, so an email Gmail lists late is still found, and an email already kept is never kept or told twice.

Checked by: code and SubQ

### REQ-GMAIL-09: A conversation read once is answered from log.db

`log gmail read` keeps what it read and marks the conversation backfilled, so the next read is answered from log.db while the watch is live and caught up (rule 160). `--quotes`, `--saveTo` and `--json` always read Gmail. A send first waits for the account to catch up, and is held when they wrote after the draft was read.

Checked by: code and SubQ

## Wiring

### REQ-GMAIL-04: The platform is wired into the CLI and the direct-API routes

gmail is in PLATFORMS and PLATFORM_SITES, its session command is in COMMANDS, and its session route is in DIRECT_ROUTES.

Checked by: code and SubQ

## Related

- Up: [All specs](README.md)
- [Gmail platform](../platforms/gmail/README.md) · [Gmail guide](../guides/gmail.md)
- Across: [YouTube spec](youtube.md) · [Fiverr spec](fiverr.md)
