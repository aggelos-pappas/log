Status: draft

# X Chat message Specification

- **What it does:** opens every encrypted X Chat message the account's keys can open, live or caught up, and says plainly when one can't be opened.
- **Entrypoints:** `xchat_stream` (live) and `synced_inbox` (catch-up) in `python/twitterApi/engine.py`; `surfaceStored` in `src/twitter/dm/stored/client.ts`.

[Plan index](__plan__.md) · [Research](../../research/twitterApi/xchatMessage.md) · [Proof strategy](../../research/twitterApi/xchatMessage.md#proof-strategy)

```mermaid
stateDiagram-v2
  [*] --> open: its key is held
  [*] --> waitingForKey: no key yet
  [*] --> waitingForUnlock: X Chat is locked
  [*] --> waitingForRetry: it failed another way
  waitingForUnlock --> open: X Chat unlocks
  waitingForKey --> open: the key arrives
  waitingForRetry --> open: a retry works
  waitingForKey --> neverOpens: 7 daily tries
  waitingForRetry --> neverOpens: 7 daily tries
  neverOpens --> open: its key is held after all
  open --> [*]: in the inbox, once
```

**Caption:** One message's states. Every state but `open` keeps the encrypted source.

The code is written and tested. The plan stays a draft because the two independent reviews have not been done.

## Invariants

| Promise | Model | Test in `test_xchatKeys.py` |
| --- | --- | --- |
| A catch-up never takes the live watcher's keys | `SignersKept` | `test_a_catch_up_never_takes_the_live_watchers_keys` |
| A message past the cursor is always saved, opened or with its encrypted source | `NeverLost` | `test_a_catch_up_cut_off_before_it_saves_reads_the_same_messages_again` |
| A message whose key X shares ends up in the inbox, however late | `SharedKeyOpens` | `test_a_key_that_comes_after_a_restart_still_opens_the_message` |
| The tries stop, and only then does a message say it never opens | `Bounded` | `test_a_message_whose_key_is_never_shared_ends_with_a_reason_after_seven_tries` |
| An opened message stays open, and is kept once | `OpenStays` | `test_the_same_message_pushed_twice_and_caught_up_is_kept_once` |

## Decisions

- **How many tries?** Assumed: 5 in the first 43 minutes while watching, then one a day for 7 days.
- **Which late messages wake the agent?** Assumed: only those from the last 24 hours. Older ones are added quietly.
- **How far back are hidden messages added?** Assumed: 30 days, the same as an inbox read.
