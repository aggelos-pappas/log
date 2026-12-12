# rt3

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `rt3.fiverr.com/` |
| Sends | — |
| Reads | — |
| Called from | — |
| rea | `ev_6f398c5069783455e2b05584b09a18882f57fbae477bd9847c72d53df7811fff` |

Seen 20 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 5 | 101 | 1167–1564 ms | 50313–291075 ms | — |
| inspect | step 4: goto /seller_onboarding/overview | 1 | 101 | 1472 ms | 6478 ms | — |
| inspect | step 37: snapshot | 1 | 101 | 1467 ms | 63739 ms | — |
| inspect | step 82: goto /users/<name:1>/manage_gigs/new | 1 | 101 | 1321 ms | 3541 ms | — |
| inspect | step 111: click e269 | 1 | 101 | 1388 ms | 5222 ms | — |
| inspect | step 176: goto /users/<name:1>/manage_gigs/new | 1 | 101 | 1468 ms | 3388 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 101 | 1498 ms | 6545 ms | — |
| inspect | step 244: type e1300 | 3 | 101 | 1405–1885 ms | 77031–94238 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 101 | 1473 ms | 4933 ms | — |
| inspect | step 246: type e252 | 3 | 101 | 1413–1569 ms | 76581–93624 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 101 | 1524 ms | 3617 ms | — |
| inspect | step 278: goto /users/<name:1>/manage_gigs | 1 | 101 | 1431 ms | 4365 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 101, 1403 ms

Sent:

```json
null
```

Answered:

```json
null
```

**runs/inspect/20261204T102201_**, step 4: goto /seller_onboarding/overview: 101, 1472 ms

Sent:

```json
null
```

Answered:

```json
null
```

**runs/inspect/20261204T102201_**, step 37: snapshot: 101, 1467 ms

Sent:

```json
null
```

Answered:

```json
null
```

<!-- facts:end -->

## What it does

This is the live-update socket itself: the browser opens `rt3.fiverr.com` and the server switches it to a websocket (status 101). The address and login token come from [realtimeWebsocket](realtimeWebsocket.md). rea found no code that sends it; the evidence is the request's own recorded calls.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 20 times in the recorded gig-setup inspect run, right after each realtimeWebsocket call, on page loads and while typing. Nothing was recorded inside the socket, so we don't know yet what Fiverr pushes over it.

## What can go wrong

Every call answered 101, the normal answer when a socket opens. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. If the socket drops, the page carries on without live updates.

## Related

- Up: [fiverr](../README.md)
