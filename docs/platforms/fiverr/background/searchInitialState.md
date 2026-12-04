# searchInitialState

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/search/initial_state` |
| Sends | — |
| Reads | `popular_searches`, `active_experiments` |
| Called from | `runs/inspect/20261204T102201_/script18.js:5 76349`, `runs/inspect/20261204T102201_/script30.js:5 22930`, `runs/inspect/20261204T102201_/script369.js:5 76349` |
| rea | `ev_681550ef481ce32134c6b8107bcec5f68543bfeb2d89217aeb57896e68968567` |

Seen 1 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 3: snapshot | 1 | 200 | 378 ms | 15762 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 3: snapshot: 200, 378 ms

Sent:

```json
null
```

Answered:

```json
{
  "popular_searches": [
    {
      "value": "logo design",
      "type": "local"
    },
    {
      "value": "video editing",
      "type": "local"
    },
    {
      "value": "data entry",
      "type": "local"
    },
    {
      "value": "website development",
      "type": "local"
    },
    {
      "value": "ai video",
      "type": "local"
    },
    {
      "value": "shopify store design",
      "type": "local"
    },
    "… 4 more"
  ],
  "active_experiments": {}
}
```

<!-- facts:end -->

## What it does

Gets what the search box shows before anything is typed (`GET /search/initial_state`): a list of popular searches and any active experiments. rea's reading only found the names the search bar uses for this call (initial autocomplete, success, failed), not the call itself.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired once in the recorded gig-setup inspect run, at step 3 (a snapshot) as the first page loaded. It only fills the search box, so a gig flow would ignore it.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
