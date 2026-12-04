# recommendationsPersonalizedContentSectionRncCarousels

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/recommendations/personalized_content/section/rnc_carousels` |
| Sends | `pageName`, `funnelName`, `app_name`, `perseus_name` |
| Reads | `pageName`, `funnelName`, `sections.rnc_carousels` |
| Called from | — |
| rea | `ev_fffcfff87dd0145c5a24debb05a52ee2e144425f75ebd4144f4f2f7b84a2d5a6` |

Seen 1 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 1 | 200 | 528 ms | 84111 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 528 ms

Sent:

```json
{
  "pageName": "tailored_homepage",
  "funnelName": "tailored_homepage",
  "app_name": "tailored_homepage_perseus",
  "perseus_name": "tailored_homepage_perseus"
}
```

Answered:

```json
{
  "pageName": "tailored_homepage",
  "funnelName": "tailored_homepage",
  "sections": {
    "rnc_carousels": [
      {
        "uuid": "67322adb-e1f6-472e-a0e1-b02870aa16ab",
        "type": "gigs_sliding_carousel",
        "type_web": "gigs_sliding_carousel",
        "type_mobile_web": "gigs_sliding_carousel",
        "name": "<name:1>",
        "position": 1,
        "properties": {
          "gigs": [
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "… 7 more"
          ],
          "titleSections": [
            "(2 fields)"
          ]
        },
        "componentTitle": "Gigs you may like",
        "contextEnrichment": {
          "impressionEnrichment": {
            "listings": "(4 fields)"
          },
          "context": {
            "currency": "(6 fields)",
            "pageCtxId": "ccf6498d86f947398f9a512fd0847283",
            "userId": "<userId:1>",
            "queryParameters": "(1 fields)",
            "sourcePage": "tailored_homepage",
            "viewportType": "tailored_homepage",
            "sourceComponent": "views_related",
            "currentPage": "tailored_homepage"
          },
          "isTouch": false
        },
        "items": {
          "gigs": [
            "(40 fields)",
            "(41 fields)",
            "(39 fields)",
            "(41 fields)",
            "(40 fields)",
            "(40 fields)",
            "… 7 more"
          ]
        }
      },
      {
        "uuid": "55bc2c8d-e863-4442-9e89-2e17a9151bcf",
        "type": "pro_gigs_sliding_carousel",
        "type_web": "pro_gigs_sliding_carousel",
        "type_mobile_web": "pro_gigs_list_view",
        "name": "<name:2>",
        "position": 2,
        "properties": {
          "gigs": [
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)"
          ],
          "titleSections": [
            "(2 fields)"
          ],
          "subtitles": [
            "(2 fields)"
          ],
          "showMore": {
            "type": "link",
            "value": "Show All",
            "namedRoute": "short_category_sub_category",
            "urlParams": "(2 fields)",
            "queryParams": "(1 fields)"
          },
          "metadata": {
            "service_id": 549
          }
        },
        "componentTitle": "Verified Pro services in UGC Videos",
        "contextEnrichment": {
          "impressionEnrichment": {
            "listings": "(4 fields)"
          },
          "context": {
            "currency": "(6 fields)",
            "pageCtxId": "ccf6498d86f947398f9a512fd0847283",
            "userId": "<userId:1>",
            "queryParameters": "(1 fields)",
            "sourcePage": "tailored_homepage",
            "viewportType": "tailored_homepage",
            "sourceComponent": "pro_recommendations_by_sc",
            "currentPage": "tailored_homepage"
          },
          "isTouch": false
        },
        "items": {
          "gigs": [
            "(41 fields)",
            "(41 fields)",
            "(41 fields)",
            "(40 fields)",
            "(40 fields)"
          ]
        }
      },
      {
        "uuid": "f28eb080-0f71-423e-9276-3e715333c545",
        "type": "gigs_sliding_carousel",
        "type_web": "gigs_sliding_carousel",
        "type_mobile_web": "gigs_list_view",
        "name": "<name:3>",
        "position": 3,
        "properties": {
          "gigs": [
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "… 14 more"
          ],
          "titleSections": [
            "(2 fields)"
          ],
          "showMore": {
            "type": "link",
            "value": "Show All",
            "namedRoute": "short_category_sub_category",
            "urlParams": "(2 fields)"
          },
          "metadata": {
            "service_id": 549
          }
        },
        "componentTitle": "Most popular Gigs in UGC Videos",
        "contextEnrichment": {
          "impressionEnrichment": {
            "listings": "(4 fields)"
          },
          "context": {
            "currency": "(6 fields)",
            "pageCtxId": "ccf6498d86f947398f9a512fd0847283",
            "userId": "<userId:1>",
            "queryParameters": "(1 fields)",
            "sourcePage": "tailored_homepage",
            "viewportType": "tailored_homepage",
            "sourceComponent": "cold_start_and_rnc",
            "currentPage": "tailored_homepage"
          },
          "isTouch": false
        },
        "items": {
          "gigs": [
            "(40 fields)",
            "(40 fields)",
            "(40 fields)",
            "(39 fields)",
            "(40 fields)",
            "(40 fields)",
            "… 14 more"
          ]
        }
      }
    ]
  }
}
```

<!-- facts:end -->

## What it does

Asks Fiverr for the recommended gig carousels on the home page (`POST /recommendations/personalized_content/section/rnc_carousels`), sending the page, funnel and app names. The answer holds carousels such as "Gigs you may like". rea found no code that sends this exact path; the evidence is the request's own recorded call, which matches the by-section path pattern rea found for [recommendationsPersonalizedContent](recommendationsPersonalizedContent.md).

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired once in the recorded gig-setup inspect run, between named steps, on the home page. It only fills a carousel, so a gig flow would ignore it.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
