# manageGigsCategorySuggestion

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/category_suggestion` |
| Sends | — |
| Reads | `status`, `suggestions` |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 aa` |
| rea | `ev_680beee4981a405b71781a263550079751df55bf65a70fc09169706de683d082` |

Seen 15 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | type: 63 chars in 172 key steps, 11610 ms (myuri) | 1 | 200 | 482 ms | 98 ms | — |
| inspect | step 21: fillRole textbox "…" | 2 | 200 | 471–521 ms | 4831–10546 ms | — |
| inspect | step 23: fillRole textbox "…" | 1 | 200 | 397 ms | 14955 ms | — |
| inspect | step 83: type e209 | 3 | 200 | 457–549 ms | 7328–14830 ms | — |
| inspect | step 85: type e209 | 1 | 200 | 492 ms | 3860 ms | — |
| inspect | type: 53 chars in 154 key steps, 11125 ms (myuri) | 1 | 200 | 466 ms | 369 ms | — |
| inspect | step 111: click e269 | 1 | 304 | 454 ms | 3917 ms | — |
| inspect | step 177: type e209 | 1 | 200 | 832 ms | 4534 ms | — |
| inspect | type: 41 chars in 102 key steps, 10813 ms (myuri) | 1 | 200 | 566 ms | 411 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 557 ms | 5384 ms | — |
| inspect | step 245: goto /users/<name:13>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 507 ms | 3249 ms | — |
| inspect | step 247: goto /users/<name:13>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 537 ms | 2185 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, type: 63 chars in 172 key steps, 11610 ms (myuri): 200, 482 ms

Sent:

```json
{
  "query": {
    "gig_title": "build your business website with a CRM that captures every l"
  },
  "body": null
}
```

Answered:

```json
{
  "status": 200,
  "suggestions": [
    {
      "category_id": 10,
      "category_title": "Programming & Tech",
      "sub_category_title": "Website Development",
      "sub_category_id": 514,
      "all_sub_categories": [
        {
          "id": "<id:1>",
          "name": "<name:1>"
        },
        {
          "id": "<id:2>",
          "name": "<name:2>"
        },
        {
          "id": "<id:3>",
          "name": "<name:3>"
        },
        {
          "id": "<id:4>",
          "name": "<name:4>"
        },
        {
          "id": "<id:5>",
          "name": "<name:5>"
        },
        {
          "id": "<id:6>",
          "name": "<name:6>"
        },
        "… 19 more"
      ],
      "nested_sub_categories": {
        "10": {
          "140": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 6 more"
          ],
          "141": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "145": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "146": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "147": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "328": [
            "(2 fields)",
            "(2 fields)"
          ],
          "364": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "394": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "425": [
            "(2 fields)",
            "(2 fields)"
          ],
          "464": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "477": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "483": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "501": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "514": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 24 more"
          ],
          "515": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 4 more"
          ],
          "520": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "574": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "593": [
            "(2 fields)",
            "(2 fields)"
          ],
          "599": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "605": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "639": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    },
    {
      "category_id": 10,
      "category_title": "Programming & Tech",
      "sub_category_title": "Chatbot Development",
      "sub_category_id": 328,
      "all_sub_categories": [
        {
          "id": "<id:1>",
          "name": "<name:1>"
        },
        {
          "id": "<id:2>",
          "name": "<name:2>"
        },
        {
          "id": "<id:3>",
          "name": "<name:3>"
        },
        {
          "id": "<id:4>",
          "name": "<name:4>"
        },
        {
          "id": "<id:5>",
          "name": "<name:5>"
        },
        {
          "id": "<id:6>",
          "name": "<name:6>"
        },
        "… 19 more"
      ],
      "nested_sub_categories": {
        "10": {
          "140": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 6 more"
          ],
          "141": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "145": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "146": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "147": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "328": [
            "(2 fields)",
            "(2 fields)"
          ],
          "364": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "394": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "425": [
            "(2 fields)",
            "(2 fields)"
          ],
          "464": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "477": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "483": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "501": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "514": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 24 more"
          ],
          "515": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 4 more"
          ],
          "520": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "574": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "593": [
            "(2 fields)",
            "(2 fields)"
          ],
          "599": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "605": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "639": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    },
    {
      "category_id": 3,
      "category_title": "Graphics & Design",
      "sub_category_title": "Website Design",
      "sub_category_id": 151,
      "all_sub_categories": [
        {
          "id": "<id:7>",
          "name": "<name:7>"
        },
        {
          "id": "<id:8>",
          "name": "<name:8>"
        },
        {
          "id": "<id:9>",
          "name": "<name:9>"
        },
        {
          "id": "<id:10>",
          "name": "<name:10>"
        },
        {
          "id": "<id:11>",
          "name": "<name:11>"
        },
        {
          "id": "<id:12>",
          "name": "<name:12>"
        },
        "… 51 more"
      ],
      "nested_sub_categories": {
        "3": {
          "51": [
            "(2 fields)",
            "(2 fields)"
          ],
          "53": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "149": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "150": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "151": [
            "(2 fields)",
            "(2 fields)"
          ],
          "331": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "333": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "365": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "378": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "379": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "441": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "447": [
            "(2 fields)",
            "(2 fields)"
          ],
          "479": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "485": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "488": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "526": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "638": [
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    }
  ]
}
```

**runs/inspect/20261204T102201_**, step 21: fillRole textbox "…": 200, 521 ms

Sent:

```json
{
  "query": {
    "gig_title": "build a website and CRM that "
  },
  "body": null
}
```

Answered:

```json
{
  "status": 200,
  "suggestions": [
    {
      "category_id": 10,
      "category_title": "Programming & Tech",
      "sub_category_title": "Website Development",
      "sub_category_id": 514,
      "all_sub_categories": [
        {
          "id": "<id:1>",
          "name": "<name:1>"
        },
        {
          "id": "<id:2>",
          "name": "<name:2>"
        },
        {
          "id": "<id:3>",
          "name": "<name:3>"
        },
        {
          "id": "<id:4>",
          "name": "<name:4>"
        },
        {
          "id": "<id:5>",
          "name": "<name:5>"
        },
        {
          "id": "<id:6>",
          "name": "<name:6>"
        },
        "… 19 more"
      ],
      "nested_sub_categories": {
        "10": {
          "140": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 6 more"
          ],
          "141": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "145": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "146": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "147": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "328": [
            "(2 fields)",
            "(2 fields)"
          ],
          "364": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "394": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "425": [
            "(2 fields)",
            "(2 fields)"
          ],
          "464": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "477": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "483": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "501": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "514": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 24 more"
          ],
          "515": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 4 more"
          ],
          "520": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "574": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "593": [
            "(2 fields)",
            "(2 fields)"
          ],
          "599": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "605": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "639": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    },
    {
      "category_id": 3,
      "category_title": "Graphics & Design",
      "sub_category_title": "Website Design",
      "sub_category_id": 151,
      "all_sub_categories": [
        {
          "id": "<id:7>",
          "name": "<name:7>"
        },
        {
          "id": "<id:8>",
          "name": "<name:8>"
        },
        {
          "id": "<id:9>",
          "name": "<name:9>"
        },
        {
          "id": "<id:10>",
          "name": "<name:10>"
        },
        {
          "id": "<id:11>",
          "name": "<name:11>"
        },
        {
          "id": "<id:12>",
          "name": "<name:12>"
        },
        "… 51 more"
      ],
      "nested_sub_categories": {
        "3": {
          "51": [
            "(2 fields)",
            "(2 fields)"
          ],
          "53": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "149": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "150": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "151": [
            "(2 fields)",
            "(2 fields)"
          ],
          "331": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "333": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "365": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "378": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "379": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "441": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "447": [
            "(2 fields)",
            "(2 fields)"
          ],
          "479": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "485": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "488": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "526": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "638": [
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    },
    {
      "category_id": 10,
      "category_title": "Programming & Tech",
      "sub_category_title": "Software Development",
      "sub_category_id": 140,
      "all_sub_categories": [
        {
          "id": "<id:1>",
          "name": "<name:1>"
        },
        {
          "id": "<id:2>",
          "name": "<name:2>"
        },
        {
          "id": "<id:3>",
          "name": "<name:3>"
        },
        {
          "id": "<id:4>",
          "name": "<name:4>"
        },
        {
          "id": "<id:5>",
          "name": "<name:5>"
        },
        {
          "id": "<id:6>",
          "name": "<name:6>"
        },
        "… 19 more"
      ],
      "nested_sub_categories": {
        "10": {
          "140": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 6 more"
          ],
          "141": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "145": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "146": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "147": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "328": [
            "(2 fields)",
            "(2 fields)"
          ],
          "364": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 1 more"
          ],
          "394": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "425": [
            "(2 fields)",
            "(2 fields)"
          ],
          "464": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "477": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "483": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "501": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "514": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 24 more"
          ],
          "515": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "… 4 more"
          ],
          "520": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "574": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "593": [
            "(2 fields)",
            "(2 fields)"
          ],
          "599": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "605": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ],
          "639": [
            "(2 fields)",
            "(2 fields)",
            "(2 fields)",
            "(2 fields)"
          ]
        }
      }
    }
  ]
}
```

**runs/inspect/20261204T102201_**, step 23: fillRole textbox "…": 200, 397 ms

Sent:

```json
{
  "query": {
    "gig_title": "build a CRM that turns your traffic into a flood of paying c"
  },
  "body": null
}
```

Answered:

```json
{
  "status": 200,
  "suggestions": []
}
```

<!-- facts:end -->

## What it does

Suggests a category and subcategory from the gig title as the seller types it. rea's reading of the code shows the gig editor sends the title in the query and keeps the `suggestions` list it gets back.

## What our machine does with it

Nothing in log sends this yet. It fired again and again during the recorded gig-setup inspect run while the gig title was being typed (steps 21, 23, 83, 85 and 177, and the typing between them). A future gig flow would wait for the answer after typing the title and before picking the category, so the choice matches what Fiverr offers.

## What can go wrong

Seen as 200, and 304 on reloads when nothing had changed. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. When it fails the gig editor reports it and no suggestions show, but the category can still be picked by hand.

## Related

- Up: [fiverr](../README.md)
