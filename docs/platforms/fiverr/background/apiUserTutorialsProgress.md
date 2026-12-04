# apiUserTutorialsProgress

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/api/user_tutorials/progress` |
| Sends | `tutorial_type`, `step`, `is_completed` |
| Reads | `user_id`, `type`, `completion_step`, `is_completed`, `created_at`, `updated_at` |
| Called from | `runs/inspect/20261204T102201_/script39.js:210 anonymous`, `runs/inspect/20261204T102201_/script51.js:152 jg`, `runs/inspect/20261204T102201_/script46.js:640 ewa`, `runs/inspect/20261204T102201_/script237.js:1 startTour` |
| rea | `ev_6321583b4f3a7f1fdf6c074cb7281faa0d44332f52ddf078c8c3054feec11d57` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 5 | 200 | 382–1229 ms | 57715–282783 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 499 ms

Sent:

```json
{
  "tutorial_type": "OPT",
  "step": 0,
  "is_completed": false
}
```

Answered:

```json
{
  "user_id": "<userId:1>",
  "type": "OPT",
  "completion_step": 0,
  "is_completed": false,
  "created_at": "2026-12-04T11:33:55.236Z",
  "updated_at": "2026-12-04T11:33:55.236Z"
}
```

<!-- facts:end -->

## What it does

Saves how far the account has got through one of Fiverr's on-page walkthroughs. The page sends a `PUT` with the tutorial type, the step number and whether it is finished, and Fiverr answers with the stored progress. In the recording it was the `OPT` walkthrough on the trust-and-safety tutorial page, moving through steps 0, 1 and 2 without finishing; rea only found the walkthrough's `startTour` code near it, not the exact sender.

## What our machine does with it

Nothing in log sends this yet. It fired five times during the recorded gig-setup inspect run while the walkthrough moved forward. A future flow that has to get past this walkthrough could wait for its 200 to confirm each step was saved.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. A failed save would most likely just show the walkthrough again next time.

## Related

- Up: [fiverr](../README.md)
