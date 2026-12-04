# verificationsTraderDetailsStatus

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/verifications/trader-details/status` |
| Sends | `status` |
| Reads | `status`, `isTraderStatusLocked`, `isExistingSeller`, `verificationProvider` |
| Called from | — |
| rea | `ev_48ae5f26321815834f6224cc9d183c72481ad75ebdb4d64a9be568aaaf983413` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | scroll: +891px in 7 wheel steps (myuri), 141 ms | 1 | 200 | 384 ms | 4420 ms | — |
| inspect | POST 0 /v3/relay (0 ms) | 2 | 200 | 379–421 ms | 290170–294481 ms | — |
| inspect | step 175: click e844 | 1 | 200 | 729 ms | 4519 ms | — |
| inspect | step 277: click e288 | 1 | 200 | 466 ms | 4402 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, scroll: +891px in 7 wheel steps (myuri), 141 ms: 200, 384 ms

Sent:

```json
null
```

Answered:

```json
{
  "status": "unspecified",
  "isTraderStatusLocked": false,
  "isExistingSeller": false,
  "verificationProvider": "persona"
}
```

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 379 ms

Sent:

```json
null
```

Answered:

```json
{
  "status": "unspecified",
  "isTraderStatusLocked": false,
  "isExistingSeller": false,
  "verificationProvider": "persona"
}
```

**runs/inspect/20261204T102201_**, step 175: click e844: 200, 729 ms

Sent:

```json
null
```

Answered:

```json
{
  "status": "not_trader",
  "isTraderStatusLocked": false,
  "isExistingSeller": false,
  "verificationProvider": "persona"
}
```

<!-- facts:end -->

## What it does

Reads, and when answered sets, whether the seller is declared a trader (`GET` and `PUT /verifications/trader-details/status`). The answer gives the status, whether it is locked, whether this is an existing seller and which verification provider is used. rea found no code that sends it; the evidence is the request's own recorded calls.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 5 times in the recorded gig-setup inspect run. The status was unset at first and set after the step 175 click, which matches the PUT. A future gig flow would wait for this answer to confirm the declaration was saved.

## What can go wrong

All calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. A locked status (`isTraderStatusLocked: true`) would mean it can no longer be changed from the page.

## Related

- Up: [fiverr](../README.md)
