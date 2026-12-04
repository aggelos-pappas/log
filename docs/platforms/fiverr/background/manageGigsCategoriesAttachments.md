# manageGigsCategoriesAttachments

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/categories/attachments` |
| Sends | — |
| Reads | — |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 i0`, `runs/inspect/20261204T102201_/script533.js:2 31`, `runs/inspect/20261204T102201_/script32.js:1 tH`, `runs/inspect/20261204T102201_/script533.js:1 6` |
| rea | `ev_3e2f999505bf8aa4c490f2f9a0eeac25b80d6bc87aa927b305c008c62f46bc8b` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 37: snapshot | 1 | 200 | 386 ms | 61933 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 407 ms | 3515 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 441 ms | 4875 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 373 ms | 2429 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 798 ms | 1788 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 386 ms

Sent:

```json
null
```

Answered:

```json
{}
```

**runs/inspect/20261204T102201_**, step 111: click e269: 200, 407 ms

Sent:

```json
null
```

Answered:

```json
{}
```

**runs/inspect/20261204T102201_**, scroll: +759px in 7 wheel steps (myuri), 156 ms: 200, 441 ms

Sent:

```json
null
```

Answered:

```json
{}
```

<!-- facts:end -->

## What it does

Reads the attachment settings for one gig category, with the category id in the path. rea's reading of the code shows the gig editor fetches it once it knows the gig's category; in the recording the answer was an empty object every time.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run each time the gig editor loaded a category (step 37: snapshot, step 111: click e269, a scroll, and the gig edit page loads at steps 245 and 247). A future gig flow could wait for it as a sign the editor has loaded the chosen category.

## What can go wrong

Seen as 200, and 304 when the page reloaded and the browser already had the answer (304 means nothing changed, not an error). 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. The gig editor reports the failure and that part of the page does not load.

## Related

- Up: [fiverr](../README.md)
