# usersTaxForm

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/users/tax_form` |
| Sends | — |
| Reads | `citizenship`, `w9.status`, `w9.external_user_id`, `w9.address` |
| Called from | `runs/inspect/20261204T102201_/script272.js:1 ei`, `runs/inspect/20261204T102201_/script178.js:1 ay`, `runs/inspect/20261204T102201_/script251.js:1 tD`, `runs/inspect/20261204T102201_/script178.js:1 ak` |
| rea | `ev_ec50e657c089dcd288b4022152d03aec93b842c1c8d57337658d0af0074c8060` |

Seen 3 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | scroll: +891px in 7 wheel steps (myuri), 141 ms | 1 | 200 | 360 ms | 4417 ms | — |
| inspect | step 175: click e844 | 1 | 200 | 741 ms | 4503 ms | — |
| inspect | step 277: click e288 | 1 | 200 | 447 ms | 4398 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, scroll: +891px in 7 wheel steps (myuri), 141 ms: 200, 360 ms

Sent:

```json
null
```

Answered:

```json
{
  "citizenship": "unknown",
  "w9": {
    "status": "triggered",
    "external_user_id": null,
    "address": null
  }
}
```

**runs/inspect/20261204T102201_**, step 175: click e844: 200, 741 ms

Sent:

```json
null
```

Answered:

```json
{
  "citizenship": "unknown",
  "w9": {
    "status": "triggered",
    "external_user_id": null,
    "address": null
  }
}
```

**runs/inspect/20261204T102201_**, step 277: click e288: 200, 447 ms

Sent:

```json
null
```

Answered:

```json
{
  "citizenship": "unknown",
  "w9": {
    "status": "triggered",
    "external_user_id": null,
    "address": null
  }
}
```

<!-- facts:end -->

## What it does

Reads the account's tax-form state (`GET /users/<id>/tax_form`): citizenship and the status of the W-9 form. rea's reading shows the web client fetching it as the user's tax profile and reading the W-9 status from it.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 3 times in the recorded gig-setup inspect run, after a scroll and after two clicks later in the setup (steps 175 and 277). A future gig flow could read the status to know whether Fiverr will ask for a tax form before publishing.

## What can go wrong

All 3 calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
