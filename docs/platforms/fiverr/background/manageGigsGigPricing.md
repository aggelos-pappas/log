# manageGigsGigPricing

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/gig_pricing` |
| Sends | — |
| Reads | `mode`, `packages`, `upgrades`, `upgrades_per_package`, `extra_fast`, `active_packages_count`, `constraints.category_id`, `constraints.active`, `constraints.education_text`, `constraints.global`, `constraints.packages_fields`, `constraints.pricing_factors` and 9 more |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 e5`, `runs/inspect/20261204T102201_/script178.js:1 anonymous` |
| rea | `ev_7f5900e0cbd1c53dabebbb4c5137ee2d494459d2b70d815118262cf7c25f14cf` |

Seen 21 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 7: click e439 | 1 | 200 | 694 ms | 3031 ms | — |
| inspect | scroll: container +412px in 4 steps | 1 | 200 | 460 ms | 544 ms | — |
| inspect | step 37: snapshot | 1 | 200 | 1219 ms | 61927 ms | — |
| inspect | scroll: -960px in 7 wheel steps (myuri), 203 ms | 1 | 200 | 708 ms | 2760 ms | — |
| inspect | scroll: +1385px in 9 wheel steps (myuri), 250 ms | 1 | 200 | 1383 ms | 2338 ms | — |
| inspect | step 78: click e701 | 1 | 200 | 630 ms | 1793 ms | — |
| inspect | scroll: +891px in 7 wheel steps (myuri), 141 ms | 1 | 200 | 658 ms | 2869 ms | — |
| inspect | step 86: click e441 | 1 | 200 | 401 ms | 2289 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 534 ms | 3510 ms | — |
| inspect | scroll: +796px in 8 wheel steps (myuri), 172 ms | 1 | 200 | 585 ms | 2621 ms | — |
| inspect | scroll: +1667px in 12 wheel steps (myuri), 297 ms | 1 | 200 | 843 ms | 2903 ms | — |
| inspect | step 168: click e844 | 1 | 200 | 824 ms | 2010 ms | — |
| inspect | step 175: click e844 | 1 | 200 | 751 ms | 2813 ms | — |
| inspect | step 178: click e442 | 1 | 200 | 379 ms | 1895 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 1163 ms | 4860 ms | — |
| inspect | step 243: click e630 | 1 | 200 | 542 ms | 3371 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 1484 ms | 2270 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 1775 ms | 1720 ms | — |
| inspect | scroll: +1600px in 11 wheel steps (myuri), 250 ms | 1 | 200 | 1498 ms | 2923 ms | — |
| inspect | step 271: click e288 | 1 | 200 | 549 ms | 1896 ms | — |
| inspect | step 277: click e288 | 1 | 200 | 925 ms | 2669 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 7: click e439: 200, 694 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514",
    "include_constraints": "true"
  },
  "body": null
}
```

Answered:

```json
{}
```

**runs/inspect/20261204T102201_**, scroll: container +412px in 4 steps: 200, 460 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514",
    "service_type_id": "2617",
    "include_constraints": "true"
  },
  "body": null
}
```

Answered:

```json
{}
```

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 1219 ms

Sent:

```json
{
  "query": {
    "sub_cat_id": "514",
    "service_type_id": "2617",
    "gig_id": "518445173",
    "include_constraints": "true"
  },
  "body": null
}
```

Answered:

```json
{
  "mode": "packages",
  "packages": [
    "(13 fields)",
    "(13 fields)",
    "(13 fields)"
  ],
  "upgrades": [
    "(32 fields)",
    "(32 fields)",
    "(32 fields)",
    "(32 fields)",
    "(32 fields)",
    "(32 fields)",
    "… 7 more"
  ],
  "upgrades_per_package": [],
  "extra_fast": [
    "(7 fields)",
    "(7 fields)",
    "(7 fields)"
  ],
  "active_packages_count": 0,
  "constraints": {
    "category_id": 2617,
    "active": true,
    "education_text": "The scope of this service is to deliver buyers a functional website. Package prices should include predefined options at a minimum of $80. Please move your Gig to another category if you do not offer this specific service.",
    "global": "(1 items)",
    "packages_fields": "(1 items)",
    "pricing_factors": "(7 items)",
    "pricing_limitations": "(3 fields)",
    "recommended_pricing_limitations": "(3 fields)"
  },
  "custom_extras": [
    "(15 fields)",
    "(15 fields)"
  ],
  "pricing_points": {
    "min": 5,
    "max": 1000,
    "step": 5
  },
  "default_triple_sub_cats": [
    49,
    51,
    56,
    48,
    104,
    154,
    "… 14 more"
  ],
  "show_new_custom_extras_for_seller": true,
  "extra_fast_duration_limits": [
    1,
    2,
    3,
    4,
    5,
    6,
    "… 7 more"
  ]
}
```

<!-- facts:end -->

## What it does

Reads the pricing set-up for a gig: the packages, extras, fast delivery option and the category's pricing rules. rea's reading of the code shows the gig editor sends the subcategory, service type and gig id, always asking for the rules too.

## What our machine does with it

Nothing in log sends this yet. It fired many times during the recorded gig-setup inspect run, whenever the subcategory changed or the pricing page loaded (for example step 7: click e439, step 175: click e844 and step 277: click e288). A future gig flow would wait for it before filling in the packages; Fiverr's own editor will not show the pricing page without it.

## What can go wrong

Seen as 200, and 304 on reloads when nothing had changed. rea's reading of the code shows a failure here makes the gig editor show its error page. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
