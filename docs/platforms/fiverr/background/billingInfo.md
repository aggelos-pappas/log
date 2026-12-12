# billingInfo

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/billing_info` |
| Sends | — |
| Reads | `valid`, `displayed`, `mode`, `fallback`, `roles`, `modes`, `constraints`, `required_fields`, `created_at`, `updated_at`, `data.full_name`, `data.company_name` and 6 more |
| Called from | `runs/inspect/20261204T102201_/script255.js:1 iK`, `runs/inspect/20261204T102201_/script255.js:1 oe`, `runs/inspect/20261204T102201_/script255.js:1 iF`, `runs/inspect/20261204T102201_/script255.js:1 oL` |
| rea | `ev_e3fa77e5a987de0cf81651011e511ee6389366cc2af443d1140480ae0163e15c` |

Seen 3 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | scroll: +891px in 7 wheel steps (myuri), 141 ms | 1 | 200 | 387 ms | 4419 ms | — |
| inspect | step 175: click e844 | 1 | 200 | 732 ms | 4511 ms | — |
| inspect | step 277: click e288 | 1 | 200 | 1212 ms | 4398 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, scroll: +891px in 7 wheel steps (myuri), 141 ms: 200, 387 ms

Sent:

```json
{
  "query": {
    "roles": "seller"
  },
  "body": null
}
```

Answered:

```json
{
  "valid": true,
  "displayed": null,
  "mode": null,
  "fallback": true,
  "roles": [
    "seller"
  ],
  "modes": [
    "seller"
  ],
  "constraints": [],
  "required_fields": null,
  "created_at": "",
  "updated_at": "",
  "data": {
    "full_name": "<name:1>",
    "company_name": null,
    "registered_for_invoice": false,
    "email": "<email>",
    "address": {
      "country": null,
      "country_code": "CA",
      "street_address": null,
      "city": null,
      "zip_code": null,
      "region": null
    },
    "tax_info": {
      "tax_id": null,
      "pan_id": null,
      "registered": null,
      "person_of_origin": null,
      "taxability_of_service": null,
      "ca_qst_number": null,
      "accounting_status": null,
      "withholding_rate": null,
      "withholding_rate_selected": null,
      "certificates": null
    },
    "context_type": "user",
    "context_id": "246713335"
  }
}
```

**runs/inspect/20261204T102201_**, step 175: click e844: 200, 732 ms

Sent:

```json
{
  "query": {
    "roles": "seller"
  },
  "body": null
}
```

Answered:

```json
{
  "valid": true,
  "displayed": null,
  "mode": null,
  "fallback": true,
  "roles": [
    "seller"
  ],
  "modes": [
    "seller"
  ],
  "constraints": [],
  "required_fields": null,
  "created_at": "",
  "updated_at": "",
  "data": {
    "full_name": "<name:1>",
    "company_name": null,
    "registered_for_invoice": false,
    "email": "<email>",
    "address": {
      "country": null,
      "country_code": "CA",
      "street_address": null,
      "city": null,
      "zip_code": null,
      "region": null
    },
    "tax_info": {
      "tax_id": null,
      "pan_id": null,
      "registered": null,
      "person_of_origin": null,
      "taxability_of_service": null,
      "ca_qst_number": null,
      "accounting_status": null,
      "withholding_rate": null,
      "withholding_rate_selected": null,
      "certificates": null
    },
    "context_type": "user",
    "context_id": "246713335"
  }
}
```

**runs/inspect/20261204T102201_**, step 277: click e288: 200, 1212 ms

Sent:

```json
{
  "query": {
    "roles": "seller"
  },
  "body": null
}
```

Answered:

```json
{
  "valid": true,
  "displayed": null,
  "mode": null,
  "fallback": true,
  "roles": [
    "seller"
  ],
  "modes": [
    "seller"
  ],
  "constraints": [],
  "required_fields": null,
  "created_at": "",
  "updated_at": "",
  "data": {
    "full_name": "<name:1>",
    "company_name": null,
    "registered_for_invoice": false,
    "email": "<email>",
    "address": {
      "country": null,
      "country_code": "CA",
      "street_address": null,
      "city": null,
      "zip_code": null,
      "region": null
    },
    "tax_info": {
      "tax_id": null,
      "pan_id": null,
      "registered": null,
      "person_of_origin": null,
      "taxability_of_service": null,
      "ca_qst_number": null,
      "accounting_status": null,
      "withholding_rate": null,
      "withholding_rate_selected": null,
      "certificates": null
    },
    "context_type": "user",
    "context_id": "246713335"
  }
}
```

<!-- facts:end -->

## What it does

Reads the seller's billing details: name, country, tax fields and whether the record is valid for the seller role. The page asks for it as a `GET` with `roles=seller`, and rea's reading of the code ties it to Fiverr's billing-info form and its tax notice.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run on the gig edit pages, after step 175: click e844, step 277: click e288 and one scroll. A future gig flow could read `valid` from it to tell whether billing details still need filling in before the gig can go live.

## What can go wrong

All three calls were 200. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
