# sellerDashboardPageApiSellervacationdataBelaruspayoutbannerdataProfilestrengthdataResourcesdata

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/seller-dashboard-page/api/sellerVacationData,belarusPayoutBannerData,profileStrengthData,resourcesData` |
| Sends | — |
| Reads | — |
| Called from | — |
| rea | `ev_1edfa9a37c58595fb309466ef3c4d7df3aa1e271c1dc176387a6abecdac33fa2` |

Seen 2 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 2 | 200 | 371–526 ms | 48980–285031 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 526 ms

Sent:

```json
{
  "query": {
    "batch": "1",
    "input": {
      "3": {
        "limit": 10
      }
    }
  },
  "body": null
}
```

Answered:

```json
[
  {
    "result": {
      "data": null
    }
  },
  {
    "result": {
      "data": {
        "billingCountryCode": "CA"
      }
    }
  },
  {
    "result": {
      "data": {
        "agency": null,
        "consultations": {
          "freeConsultationsEligible": false
        },
        "schedulingSettings": null,
        "benefits": {
          "introVideo": {
            "eligible": true
          },
          "portfolio": {
            "eligible": true
          },
          "notableClients": {
            "eligible": false
          },
          "consultations": {
            "eligible": false
          },
          "linkedinIntegration": {
            "eligible": false
          }
        },
        "connectedIntegrations": {
          "linkedin": {
            "connected": false
          }
        },
        "portfolios": {
          "nodes": [
            {
              "id": "<id:1>"
            }
          ]
        },
        "certifications": [],
        "activeEducations": [
          {
            "school": "University of Salford"
          }
        ],
        "workExperiences": {
          "nodes": []
        },
        "notableClients": []
      }
    }
  },
  {
    "result": {
      "data": {
        "data": [],
        "totalCount": 0,
        "pageInfo": {
          "hasNextPage": false,
          "endCursor": null
        }
      }
    }
  }
]
```

<!-- facts:end -->

## What it does

One batched read for the seller dashboard (`GET /seller-dashboard-page/api/...`) that asks for four things at once: vacation settings, a payout banner, profile strength and resources. The answer is a list with one result per part. rea found no code that sends it; the evidence is the request's own recorded calls.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired twice in the recorded gig-setup inspect run, between named steps. A future flow could read the profile-strength part to see what the profile still lacks, but nothing reads it today.

## What can go wrong

Both calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. One part can come back empty (`data: null`) while the others fill in, so a reader has to check each part on its own.

## Related

- Up: [fiverr](../README.md)
