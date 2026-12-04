# realtimeWebsocket

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/realtime/websocket` |
| Sends | — |
| Reads | `success`, `username`, `token`, `subscription`, `url` |
| Called from | `runs/inspect/20261204T102201_/script531.js:7 346`, `runs/inspect/20261204T102201_/script16.js:1 statement` |
| rea | `ev_f8053ab651d31dfea82107895ec108245235c6653ab485d32d5c61d22295d5fb` |

Seen 19 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 5 | 201 | 296–449 ms | 48626–289641 ms | — |
| inspect | step 4: goto /seller_onboarding/overview | 1 | 201 | 336 ms | 3939 ms | — |
| inspect | step 37: snapshot | 1 | 201 | 308 ms | 61916 ms | — |
| inspect | step 82: goto /users/<name:1>/manage_gigs/new | 1 | 201 | 329 ms | 1989 ms | — |
| inspect | step 111: click e269 | 1 | 201 | 328 ms | 3488 ms | — |
| inspect | step 176: goto /users/<name:1>/manage_gigs/new | 1 | 201 | 330 ms | 1704 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 201 | 304 ms | 4714 ms | — |
| inspect | step 244: type e1300 | 3 | 201 | 353–568 ms | 74829–92148 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 201 | 300 ms | 2105 ms | — |
| inspect | step 246: type e252 | 3 | 201 | 302–309 ms | 74733–91971 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 201 | 706 ms | 1536 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 201, 449 ms

Sent:

```json
null
```

Answered:

```json
{
  "success": true,
  "username": "<username:1>",
  "token": "<token>",
  "subscription": "6c281553-e26d-4c00-94bc-39a5a75b4ba2",
  "url": "wss://rt3.fiverr.com"
}
```

**runs/inspect/20261204T102201_**, step 4: goto /seller_onboarding/overview: 201, 336 ms

Sent:

```json
null
```

Answered:

```json
{
  "success": true,
  "username": "<username:1>",
  "token": "<token>",
  "subscription": "3546af43-8789-4d29-96dc-69f328744f6f",
  "url": "wss://rt3.fiverr.com"
}
```

**runs/inspect/20261204T102201_**, step 37: snapshot: 201, 308 ms

Sent:

```json
null
```

Answered:

```json
{
  "success": true,
  "username": "<username:1>",
  "token": "<token>",
  "subscription": "03745e56-e553-48d6-b359-23d94ccddf0b",
  "url": "wss://rt3.fiverr.com"
}
```

<!-- facts:end -->

## What it does

Gets the settings for Fiverr's live-update connection (`POST /realtime/websocket`). rea's reading shows the socket handler calling it, then connecting with the returned username, token and subscription. The answer names the socket address on rt3.fiverr.com.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 19 times in the recorded gig-setup inspect run, on most page loads (seller onboarding, the new-gig and gig-edit pages) and while typing. Each one is followed by the [rt3](rt3.md) socket opening.

## What can go wrong

Every call answered 201. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. If it fails, the page just runs without live updates. The token in the answer is a secret and is taken out of our records.

## Related

- Up: [fiverr](../README.md)
