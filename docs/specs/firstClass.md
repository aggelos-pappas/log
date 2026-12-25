---
title: "First-class platforms"
---

# First-class platforms

X is the platform log does everything for. Every other platform is measured against it, and whatever it lacks is written down with what the owner notices because of it, so a half-built platform is never mistaken for a quiet one. Rules 83, 117 and 123.

## Measuring

### REQ-FIRSTCLASS-01: Each piece is read from the code, not claimed

`piecesOf` measures the pieces in `PIECE_IDS` for a platform from what is wired: its session command, `WATCHER_PLATFORMS`, `KNOWN_TYPES`, `CAPABILITIES`, its use cases, and its commands' calls to `readSourceFor`, `guardSend` and `waitCaughtUp`.

Checked by: code and SubQ

### REQ-FIRSTCLASS-02: A missing piece is listed with its reason, and a built one is taken off

`check:firstClass` runs on commit and push. It fails when a platform lacks a piece that `FIRST_CLASS_GAPS` doesn't list, when a listed gap is already built, when a gap has no reason, and when X itself loses a piece. A gap is `missing`, or `notOffered` when the platform has no such thing.

Checked by: code and SubQ

## Telling people

### REQ-FIRSTCLASS-03: The list and its symptoms are one generated page

`docs/platforms/firstClass.md` is written by `bun run docs:build`: a table of every platform and piece, what the owner notices for each gap and why it is there, and how to build each piece.

Checked by: code and SubQ

### REQ-FIRSTCLASS-04: Every session starts knowing which platforms are silent

The accounts and engines block of SessionStart ends with `firstClassLine`: the platforms nothing arrives live from, and the live ones still missing pieces.

Checked by: code and SubQ

## Alerts

### REQ-FIRSTCLASS-05: A live platform can't borrow another's words

`REPLY_STEPS`, `CONTEXTS`, `WATCH_COMMANDS` and `WATCHER_CODE` each have an entry for every `WatcherPlatform`, so a platform added to `WATCHER_PLATFORMS` without its own alert, reply steps or code folders doesn't compile. A platform outside the list gets the shared `messagesRead` and `messagesSendLive` steps, never X's.

Checked by: code and SubQ

### REQ-FIRSTCLASS-06: A platform with no push connection gets its watch from shared parts

`python/platformKit/pollWatch.py` asks on a timer, starting from a saved position, and `reader` counts each request in the account's governor. A refusal ends the watch. A dropped connection is tried again, and the third drop in a row ends it. `platformWatchCommand` makes the command around it on `ownOrAttach`, and `storeFeedEvent`, `recordFeedPosition` and `feedCatchUp` keep the messages, the position and the catch-up.

Checked by: code and SubQ

## Related

- Up: [All specs](README.md)
- [First-class platforms](../platforms/firstClass.md) · [Platform scaffold](platformScaffold.md) · [Watchers](watchers.md)
