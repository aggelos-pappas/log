# inboxCountersUnread

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/inbox/counters/unread` |
| Sends | — |
| Reads | `count` |
| Called from | `runs/inspect/20261204T102201_/script99.js:13 getJobInfo`, `runs/inspect/20261204T102201_/script386.js:1 statement` |
| rea | `ev_6dba4f86dcbe4c1a118695eb81a5395429e6f5d78fdd7f28a5b42cfe606b1aac` |

Seen 19 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 4 | 200 | 291–335 ms | 48931–290228 ms | — |
| inspect | step 4: goto /seller_onboarding/overview | 1 | 200 | 317 ms | 4564 ms | — |
| inspect | step 37: snapshot | 1 | 200 | 301 ms | 61962 ms | — |
| inspect | step 82: goto /users/<name:1>/manage_gigs/new | 1 | 200 | 323 ms | 2147 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 1030 ms | 3537 ms | — |
| inspect | step 176: goto /users/<name:1>/manage_gigs/new | 1 | 200 | 353 ms | 1888 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 344 ms | 4931 ms | — |
| inspect | step 244: type e1300 | 3 | 200 | 321–439 ms | 74972–92151 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 200 | 310 ms | 2521 ms | — |
| inspect | step 246: type e252 | 3 | 200 | 294–458 ms | 74834–92146 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 200 | 634 ms | 1796 ms | — |
| inspect | step 278: goto /users/<name:1>/manage_gigs | 1 | 200 | 454 ms | 3077 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 335 ms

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

**runs/inspect/20261204T102201_**, step 4: goto /seller_onboarding/overview: 200, 317 ms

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

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 301 ms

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

Reads how many unread inbox messages the account has. rea's reading of the code shows Fiverr uses the count to decide whether to show an "unread messages" prompt, and treats any error as zero.

## What our machine does with it

Nothing in log sends this yet. It fired on almost every page load during the recorded gig-setup inspect run, from the seller onboarding page (step 4) through the gig edit pages to the gig list (step 278). A gig flow does not need to wait for it; it is the page keeping the inbox badge up to date.

## What can go wrong

Every call was 200. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. Fiverr's own page hides the prompt when this fails, so a failure alone says nothing about the gig.

## Related

- Up: [fiverr](../README.md)
