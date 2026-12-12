# usersManageGigs

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/users/manage_gigs` |
| Sends | — |
| Reads | `code`, `gig_cached_slug`, `reqs_ids`, `gig_id` |
| Called from | `runs/inspect/20261204T102201_/script272.js:1 ei`, `runs/inspect/20261204T102201_/script178.js:1 ay`, `runs/inspect/20261204T102201_/script251.js:1 tD`, `runs/inspect/20261204T102201_/script178.js:1 ak` |
| rea | `ev_e5f1fbeb9000ea1029a1c3e32f702ad13323648c3095db7615798e5630022402` |

Seen 15 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 37: snapshot | 1 | 200 | 976 ms | 59107 ms | — |
| inspect | scroll: -960px in 7 wheel steps (myuri), 203 ms | 1 | 200 | 1653 ms | 1197 ms | — |
| inspect | scroll: +1385px in 9 wheel steps (myuri), 250 ms | 1 | 200 | 1541 ms | 893 ms | — |
| inspect | step 78: click e701 | 1 | 200 | 1132 ms | 636 ms | — |
| inspect | scroll: +891px in 7 wheel steps (myuri), 141 ms | 1 | 200 | 1012 ms | 1828 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 1286 ms | 954 ms | — |
| inspect | scroll: +796px in 8 wheel steps (myuri), 172 ms | 1 | 200 | 1587 ms | 1141 ms | — |
| inspect | scroll: +1667px in 12 wheel steps (myuri), 297 ms | 1 | 200 | 1756 ms | 1181 ms | — |
| inspect | step 168: click e844 | 1 | 200 | 1291 ms | 703 ms | — |
| inspect | step 175: click e844 | 1 | 200 | 1113 ms | 1670 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 1697 ms | 848 ms | — |
| inspect | step 243: click e630 | 1 | 200 | 1399 ms | 2015 ms | — |
| inspect | scroll: +1600px in 11 wheel steps (myuri), 250 ms | 1 | 200 | 1536 ms | 1443 ms | — |
| inspect | step 271: click e288 | 1 | 200 | 1214 ms | 653 ms | — |
| inspect | step 277: click e288 | 1 | 200 | 1094 ms | 1552 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 976 ms

Sent:

```json
{
  "------geckoformboundarye4c3d38fb775cb2ecc2919a2233d0ad2\r\nContent-Disposition: form-data; name": "\"gig[title]\"\r\n\r\nbuild a CRM that turns your traffic into a flood of paying clients\r\n------geckoformboundarye4c3d38fb775cb2ecc2919a2233d0ad2\r\nContent-Disposition: form-data; name=<name:1>"gig[category_id]\"\r\n\r\n10\r\n------geckoformboundarye4c3d38fb775cb2ecc2919a2233d0ad2\r\nContent-Disposition: form-data; name=<name:1>"gig[sub_category_id]\"\r\n\r\n514\r\n------geckoformboundarye4c3d38fb775cb2ecc2919a2233d0ad2\r\nContent-Dispos… (1956 chars)"
}
```

Answered:

```json
{
  "code": 200,
  "gig_cached_slug": "build-a-crm-that-turns-your-traffic-into-a-flood-of-paying-clients",
  "reqs_ids": [],
  "gig_id": 518445173
}
```

**runs/inspect/20261204T102201_**, scroll: -960px in 7 wheel steps (myuri), 203 ms: 200, 1653 ms

Sent:

```json
{
  "------geckoformboundary6ccc718be9aa11c5ed3ed0bc3db01f8f\r\nContent-Disposition: form-data; name": "\"gig[title]\"\r\n\r\nbuild a CRM that turns your traffic into a flood of paying clients\r\n------geckoformboundary6ccc718be9aa11c5ed3ed0bc3db01f8f\r\nContent-Disposition: form-data; name=<name:1>"gig[category_id]\"\r\n\r\n10\r\n------geckoformboundary6ccc718be9aa11c5ed3ed0bc3db01f8f\r\nContent-Disposition: form-data; name=<name:1>"gig[sub_category_id]\"\r\n\r\n514\r\n------geckoformboundary6ccc718be9aa11c5ed3ed0bc3db01f8f\r\nContent-Dispos… (105306 chars)"
}
```

Answered:

```json
{
  "code": 200
}
```

**runs/inspect/20261204T102201_**, scroll: +1385px in 9 wheel steps (myuri), 250 ms: 200, 1541 ms

Sent:

```json
{
  "------geckoformboundary3afdf2fbf6cb78073fa026fbf1a00c1a\r\nContent-Disposition: form-data; name": "\"gig[title]\"\r\n\r\nbuild a CRM that turns your traffic into a flood of paying clients\r\n------geckoformboundary3afdf2fbf6cb78073fa026fbf1a00c1a\r\nContent-Disposition: form-data; name=<name:1>"gig[category_id]\"\r\n\r\n10\r\n------geckoformboundary3afdf2fbf6cb78073fa026fbf1a00c1a\r\nContent-Disposition: form-data; name=<name:1>"gig[sub_category_id]\"\r\n\r\n514\r\n------geckoformboundary3afdf2fbf6cb78073fa026fbf1a00c1a\r\nContent-Dispos… (106411 chars)"
}
```

Answered:

```json
{
  "code": 200
}
```

<!-- facts:end -->

## What it does

Saves the gig being set up, under the seller's manage-gigs pages. In the recording it sends the gig form (the title and the other fields of the current tab) and answers with a code; the first save also returns the new gig's id, its link name and any requirement ids. rea's reading of this path only found neighbouring manage-gigs calls (requirements, video thumbnail), not the exact sender.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired 15 times in the recorded gig-setup inspect run, as the owner moved through the overview, pricing, description and requirements tabs (the clicks and scrolls that saved the form). A future gig flow would wait for this answer, and for `gig_id` on the first save, to confirm each tab was saved.

## What can go wrong

All 15 calls answered 200 with code 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. A save that comes back without the expected code means the tab was not saved, and a flow should stop there rather than move on.

## Related

- Up: [fiverr](../README.md)
