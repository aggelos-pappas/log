# notificationItemsUnreadCount

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/notification_items/unread_count` |
| Sends | — |
| Reads | `count` |
| Called from | `runs/inspect/20261204T102201_/script173.js:1 t9`, `runs/inspect/20261204T102201_/script174.js:1 au`, `runs/inspect/20261204T102201_/script369.js:7 tI`, `runs/inspect/20261204T102201_/script527.js:1 ie` |
| rea | `ev_6e2c92182427aa7c63da7961fd7648406e5846e00ee2eed22c136bc59aa3467f` |

Seen 19 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 4 | 200 | 290–336 ms | 48930–290226 ms | — |
| inspect | step 4: goto /seller_onboarding/overview | 1 | 200 | 327 ms | 4562 ms | — |
| inspect | step 37: snapshot | 1 | 200 | 306 ms | 61962 ms | — |
| inspect | step 82: goto /users/<name:1>/manage_gigs/new | 1 | 200 | 327 ms | 2143 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 343 ms | 3534 ms | — |
| inspect | step 176: goto /users/<name:1>/manage_gigs/new | 1 | 200 | 324 ms | 1884 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 1075 ms | 4930 ms | — |
| inspect | step 244: type e1300 | 3 | 200 | 329–410 ms | 74961–92150 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 200 | 377 ms | 2518 ms | — |
| inspect | step 246: type e252 | 3 | 200 | 289–309 ms | 74834–92142 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 200 | 632 ms | 1794 ms | — |
| inspect | step 278: goto /users/<name:1>/manage_gigs | 1 | 200 | 403 ms | 3077 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 336 ms

Sent:

```json
null
```

Answered:

```json
{
  "count": 0
}
```

**runs/inspect/20261204T102201_**, step 4: goto /seller_onboarding/overview: 200, 327 ms

Sent:

```json
null
```

Answered:

```json
{
  "count": 0
}
```

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 306 ms

Sent:

```json
null
```

Answered:

```json
{
  "count": 0
}
```

<!-- facts:end -->

## What it does

Reads how many unread notifications the account has, for the bell badge at the top of the page. rea only found small helpers that read an unread count, not the exact sender.

## What our machine does with it

Nothing in log sends this yet. It fired on almost every page load during the recorded gig-setup inspect run, from the seller onboarding page (step 4) to the gig list (step 278). A gig flow does not need to wait for it.

## What can go wrong

Every call was 200. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
