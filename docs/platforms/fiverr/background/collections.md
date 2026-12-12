# collections

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/collections` |
| Sends | — |
| Reads | `collections` |
| Called from | `runs/inspect/20261204T102201_/script48.js:4329 statement`, `runs/inspect/20261204T102201_/script589.js:1 py`, `runs/inspect/20261204T102201_/script147.js:1 eT`, `runs/inspect/20261204T102201_/script147.js:1 eb` |
| rea | `ev_37d495511895e47516d93d6cd96f544cd671f5d07418a7872308e4fc0f49189f` |

Seen 4 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 2 | 200 | 375–408 ms | 84108–84109 ms | — |
| inspect | step 244: type e1300 | 1 | 200 | 371 ms | 84787 ms | — |
| inspect | step 246: type e252 | 1 | 200 | 358 ms | 85940 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 375 ms

Sent:

```json
null
```

Answered:

```json
{
  "collections": []
}
```

**runs/inspect/20261204T102201_**, step 244: type e1300: 200, 371 ms

Sent:

```json
null
```

Answered:

```json
{
  "collections": []
}
```

**runs/inspect/20261204T102201_**, step 246: type e252: 200, 358 ms

Sent:

```json
null
```

Answered:

```json
{
  "collections": []
}
```

<!-- facts:end -->

## What it does

Reads the account's saved collections (Fiverr's lists of saved gigs and sellers). In the recording it came back empty every time. rea found only the page's collections menu link and the code that removes items from a collection near it, not the exact sender.

## What our machine does with it

Nothing in log sends this yet. It fired in the background during the recorded gig-setup inspect run, around step 244: type e1300 and step 246: type e252, while other Fiverr pages were open. Setting up a gig does not need it, so a future gig flow would not wait for it.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. Since gig setup does not use it, a failure here would not change the run.

## Related

- Up: [fiverr](../README.md)
