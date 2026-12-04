# usersManageGigsGigExamples

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/users/manage_gigs/gig_examples` |
| Sends | — |
| Reads | `errors`, `data.title`, `data.packages` |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 a8`, `runs/inspect/20261204T102201_/script237.js:1 children`, `runs/inspect/20261204T102201_/script237.js:1 rr` |
| rea | `ev_1ed29e901b5726a74a307dede8daf31e9145559caa24b3740b43abb4e7b3b80c` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 37: snapshot | 1 | 200 | 1219 ms | 61932 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 391 ms | 3514 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 1174 ms | 4873 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 1133 ms | 2426 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 801 ms | 1784 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 1219 ms

Sent:

```json
{
  "query": {
    "category_id": "10",
    "sub_category_id": "514",
    "size": "5",
    "offset": "0"
  },
  "body": null
}
```

Answered:

```json
{
  "errors": [],
  "data": {
    "title": {
      "id": "<id:1>",
      "title": "Gig Title & Description",
      "hbs": true,
      "data": []
    },
    "packages": {
      "id": "<id:2>",
      "title": "Packages",
      "hbs": false,
      "data": []
    }
  }
}
```

**runs/inspect/20261204T102201_**, step 111: click e269: 200, 391 ms

Sent:

```json
{
  "query": {
    "category_id": "20",
    "sub_category_id": "482",
    "size": "5",
    "offset": "0"
  },
  "body": null
}
```

Answered:

```json
{
  "errors": [],
  "data": {
    "title": {
      "id": "<id:1>",
      "title": "Gig Title & Description",
      "hbs": true,
      "data": []
    },
    "packages": {
      "id": "<id:2>",
      "title": "Packages",
      "hbs": false,
      "data": []
    }
  }
}
```

**runs/inspect/20261204T102201_**, scroll: +759px in 7 wheel steps (myuri), 156 ms: 200, 1174 ms

Sent:

```json
{
  "query": {
    "category_id": "20",
    "sub_category_id": "329",
    "size": "5",
    "offset": "0"
  },
  "body": null
}
```

Answered:

```json
{
  "errors": [],
  "data": {
    "title": {
      "id": "<id:1>",
      "title": "Gig Title & Description",
      "hbs": true,
      "data": []
    },
    "packages": {
      "id": "<id:2>",
      "title": "Packages",
      "hbs": false,
      "data": []
    }
  }
}
```

<!-- facts:end -->

## What it does

Gets example gig titles and packages for the chosen category and subcategory (`GET /users/<name>/manage_gigs/gig_examples`, with size and offset). rea's reading shows it feeding the examples pop-up on the pricing step, which asks for more as you page through.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 5 times in the recorded gig-setup inspect run, when the gig pages loaded. It is help text only, so a gig flow has no reason to wait for it.

## What can go wrong

200 was seen, and 304 (not changed, use the cached copy) when a gig edit page was opened again. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. rea's reading shows a failure is logged by the page and the pop-up stays empty.

## Related

- Up: [fiverr](../README.md)
