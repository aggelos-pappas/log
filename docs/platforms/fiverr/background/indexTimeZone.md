# indexTimeZone

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/index/time_zone` |
| Sends | — |
| Reads | — |
| Called from | `runs/inspect/20261204T102201_/script531.js:17 t`, `runs/inspect/20261204T102201_/script584.js:10 t`, `runs/inspect/20261204T102201_/script16.js:1 statement`, `runs/inspect/20261204T102201_/script113.js:1 statement` |
| rea | `ev_e4b54451a3d4e0bf490a547630c4958a26acbf42fc9086dd6229dd329dbc720e` |

Seen 1 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 278: goto /users/<name:1>/manage_gigs | 1 | 200 | 388 ms | 3075 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 278: goto /users/<name:1>/manage_gigs: 200, 388 ms

Sent:

```json
{
  "query": {
    "offset_minutes": "420"
  },
  "body": null
}
```

Answered:

```json
"success"
```

<!-- facts:end -->

## What it does

Tells Fiverr the browser's time zone, sent as a minutes offset in the query (`offset_minutes`), and Fiverr answers with the word `success`. rea did not find the exact code that sends it; the call is read from the request itself.

## What our machine does with it

Nothing in log sends this yet. It fired once during the recorded gig-setup inspect run, after step 278: goto the gig list page. It reports whatever time zone the account browser is set to (rule 35); a gig flow does not wait for it.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
