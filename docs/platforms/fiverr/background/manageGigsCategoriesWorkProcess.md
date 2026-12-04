# manageGigsCategoriesWorkProcess

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/categories/work_process` |
| Sends | — |
| Reads | `milestones`, `steps`, `template`, `validations.min_package_price`, `validations.max_milestones_duration_per_package`, `validations.max_milestones`, `validations.min_milestones_per_package`, `validations.milestones` |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 aB`, `runs/inspect/20261204T102201_/script178.js:1 aQ`, `runs/inspect/20261204T102201_/script246.js:1 sv`, `runs/inspect/20261204T102201_/script246.js:1 anonymous` |
| rea | `ev_5d326007bba28b91afaabcf4240f5b12fd987132032fea051431f738367b280a` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 37: snapshot | 1 | 200 | 365 ms | 61931 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 385 ms | 3513 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 445 ms | 4870 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 371 ms | 2396 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 802 ms | 1782 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 365 ms

Sent:

```json
{
  "query": {
    "nested_sub_category_id": "2617"
  },
  "body": null
}
```

Answered:

```json
{
  "milestones": [
    {
      "id": "<id:1>",
      "title": "Research",
      "description": "I’ll do research based on your needs.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:2>",
      "title": "Video meetup",
      "description": "We'll meet (Zoom) to discuss your project.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:3>",
      "title": "Requirements",
      "description": "We'll make sure I have everything needed to complete your project.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:4>",
      "title": "Delivery",
      "description": "I'll send you the final delivery for review and feedback.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:5>",
      "title": "Progress check",
      "description": "We'll meet to review your project status and the steps needed to finish it.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:6>",
      "title": "First draft",
      "description": "I'll prepare a first draft of the delivery.",
      "global": true,
      "visible": true
    },
    "… 13 more"
  ],
  "steps": [
    {
      "id": "<id:1>",
      "title": "Research",
      "description": "I’ll do research based on your needs.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:2>",
      "title": "Video meetup",
      "description": "We'll meet (Zoom) to discuss your project.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:3>",
      "title": "Requirements",
      "description": "We'll make sure I have everything needed to complete your project.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:4>",
      "title": "Delivery",
      "description": "I'll send you the final delivery for review and feedback.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:5>",
      "title": "Progress check",
      "description": "We'll meet to review your project status and the steps needed to finish it.",
      "global": true,
      "visible": true
    },
    {
      "id": "<id:6>",
      "title": "First draft",
      "description": "I'll prepare a first draft of the delivery.",
      "global": true,
      "visible": true
    },
    "… 13 more"
  ],
  "template": [],
  "validations": {
    "min_package_price": 100,
    "max_milestones_duration_per_package": 180,
    "max_milestones": 5,
    "min_milestones_per_package": 2,
    "milestones": {
      "max_number_of_steps": 3,
      "min_duration": 1,
      "max_duration": 30,
      "min_revisions": 0,
      "max_revisions": 9,
      "min_price": 50,
      "price_step": 5
    }
  }
}
```

**runs/inspect/20261204T102201_**, step 111: click e269: 200, 385 ms

Sent:

```json
null
```

Answered:

```json
{
  "milestones": [],
  "steps": [],
  "template": [],
  "validations": {
    "min_package_price": 100,
    "max_milestones_duration_per_package": 180,
    "max_milestones": 5,
    "min_milestones_per_package": 2,
    "milestones": {
      "max_number_of_steps": 3,
      "min_duration": 1,
      "max_duration": 30,
      "min_revisions": 0,
      "max_revisions": 9,
      "min_price": 50,
      "price_step": 5
    }
  }
}
```

**runs/inspect/20261204T102201_**, scroll: +759px in 7 wheel steps (myuri), 156 ms: 200, 445 ms

Sent:

```json
null
```

Answered:

```json
{
  "milestones": [],
  "steps": [],
  "template": [],
  "validations": {
    "min_package_price": 100,
    "max_milestones_duration_per_package": 180,
    "max_milestones": 5,
    "min_milestones_per_package": 2,
    "milestones": {
      "max_number_of_steps": 3,
      "min_duration": 1,
      "max_duration": 30,
      "min_revisions": 0,
      "max_revisions": 9,
      "min_price": 50,
      "price_step": 5
    }
  }
}
```

<!-- facts:end -->

## What it does

Reads the work-process options for a gig category: the ready-made milestones and steps a seller can pick, any template, and the limits on them. The category id is in the path and the service type can go in the query. rea's reading of the code shows the gig editor groups the milestones into general ones and ones for that service.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run each time the gig editor loaded a category (step 37: snapshot, step 111: click e269, a scroll, and the gig edit page loads at steps 245 and 247). A future gig flow that fills in milestones would wait for it so it knows which ones it can choose.

## What can go wrong

Seen as 200, and 304 on reloads when nothing had changed. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. The gig editor reports the failure and the milestone choices do not load.

## Related

- Up: [fiverr](../README.md)
