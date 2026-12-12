# recommendationsPersonalizedContent

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/recommendations/personalized_content` |
| Sends | `funnelName`, `pageName`, `app_name`, `perseus_name`, `browse_history`, `context_filters`, `subcategory` |
| Reads | `pageName`, `funnelName`, `sections.bottom` |
| Called from | `runs/inspect/20261204T102201_/script388.js:157 statement`, `runs/inspect/20261204T102201_/script113.js:1 27351`, `runs/inspect/20261204T102201_/script113.js:1 71965`, `runs/inspect/20261204T102201_/script114.js:1 eC` |
| rea | `ev_205b3ead2cbd6219f50b927678075311beb75aa79438e2c148dff8d07d539c5a` |

Seen 2 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 244: type e1300 | 1 | 200 | 665 ms | 84307 ms | — |
| inspect | step 246: type e252 | 1 | 200 | 430 ms | 85351 ms | — |

### What it sent and what came back (the newest 2 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 244: type e1300: 200, 665 ms

Sent:

```json
{
  "funnelName": "sub_category_page",
  "pageName": "listings_page",
  "app_name": "search_perseus",
  "perseus_name": "search_perseus",
  "browse_history": [],
  "context_filters": "",
  "subcategory": {
    "id": "<id:1>"
  }
}
```

Answered:

```json
{
  "pageName": "listings_page",
  "funnelName": "sub_category_page",
  "sections": {
    "bottom": [
      {
        "uuid": "8c6e52ef-8012-4475-acee-f6458fb5c8d2",
        "type": "mini_recently_viewed_carousel",
        "type_web": "mini_recently_viewed_carousel",
        "type_mobile_web": "mini_recently_viewed_carousel",
        "name": "<name:1>",
        "position": 1,
        "properties": {
          "gigs": [
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)"
          ],
          "titleSections": [
            "(2 fields)"
          ],
          "metadata": {}
        },
        "componentTitle": "Your Browsing History",
        "contextEnrichment": {
          "impressionEnrichment": {
            "listings": "(4 fields)"
          },
          "context": {
            "currency": "(6 fields)",
            "pageCtxId": "2700d803137e4acf9c68ca82a07dda70",
            "userId": "<userId:1>",
            "queryParameters": "(1 fields)",
            "sourcePage": "listings_page",
            "viewportType": "listings_page",
            "sourceComponent": "your_recently_viewed_gigs",
            "currentPage": "listings_page"
          },
          "isTouch": false
        },
        "items": {
          "gigs": [
            "(40 fields)",
            "(41 fields)",
            "(40 fields)",
            "(40 fields)"
          ]
        }
      }
    ]
  }
}
```

**runs/inspect/20261204T102201_**, step 246: type e252: 200, 430 ms

Sent:

```json
{
  "funnelName": "sub_category_page",
  "pageName": "listings_page",
  "app_name": "search_perseus",
  "perseus_name": "search_perseus",
  "browse_history": [],
  "context_filters": "",
  "subcategory": {
    "id": "<id:1>"
  }
}
```

Answered:

```json
{
  "pageName": "listings_page",
  "funnelName": "sub_category_page",
  "sections": {
    "bottom": [
      {
        "uuid": "2e7a3aa0-7c1f-4fad-9d1a-be2f7c51ad95",
        "type": "mini_recently_viewed_carousel",
        "type_web": "mini_recently_viewed_carousel",
        "type_mobile_web": "mini_recently_viewed_carousel",
        "name": "<name:1>",
        "position": 1,
        "properties": {
          "gigs": [
            "(4 fields)",
            "(4 fields)",
            "(4 fields)",
            "(4 fields)"
          ],
          "titleSections": [
            "(2 fields)"
          ],
          "metadata": {}
        },
        "componentTitle": "Your Browsing History",
        "contextEnrichment": {
          "impressionEnrichment": {
            "listings": "(4 fields)"
          },
          "context": {
            "currency": "(6 fields)",
            "pageCtxId": "1f0aed1ea591488b9a315da0ed82255e",
            "userId": "<userId:1>",
            "queryParameters": "(1 fields)",
            "sourcePage": "listings_page",
            "viewportType": "listings_page",
            "sourceComponent": "your_recently_viewed_gigs",
            "currentPage": "listings_page"
          },
          "isTouch": false
        },
        "items": {
          "gigs": [
            "(40 fields)",
            "(41 fields)",
            "(40 fields)",
            "(40 fields)"
          ]
        }
      }
    ]
  }
}
```

<!-- facts:end -->

## What it does

Asks Fiverr for recommended gig carousels on a page (`POST /recommendations/personalized_content`). It sends the page and funnel name, the app name, browse history, filters and the subcategory. The answer holds the carousel sections, such as recently viewed gigs; rea's reading shows the path and the carousel component that draws them.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired twice in the recorded gig-setup inspect run, while text was being typed (steps 244 and 246) on a listings page. It only fills a carousel, so a gig flow has no reason to wait for it.

## What can go wrong

Both calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. rea's reading shows the page falls back to an empty error panel when the answer has no gigs.

## Related

- Up: [fiverr](../README.md)
