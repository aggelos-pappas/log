# domainExpertSourcingFeaturePrice

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/domain_expert_sourcing/feature_price` |
| Sends | — |
| Reads | `sourcingPriceInCents`, `sourcingDiscountPriceInCents` |
| Called from | `runs/inspect/20261204T102201_/script192.js:1 anonymous`, `runs/inspect/20261204T102201_/script588.js:1 anonymous` |
| rea | `ev_6fde4fe3b703a885dc7b2dbe4130d42dcd64710b8c5826f537f3ab50629c956b` |

Seen 4 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 244: type e1300 | 2 | 200 | 367–388 ms | 76349–96831 ms | — |
| inspect | step 246: type e252 | 2 | 200 | 372–1088 ms | 77698–97352 ms | — |

### What it sent and what came back (the newest 2 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 244: type e1300: 200, 388 ms

Sent:

```json
null
```

Answered:

```json
{
  "sourcingPriceInCents": 19900,
  "sourcingDiscountPriceInCents": 9900
}
```

**runs/inspect/20261204T102201_**, step 246: type e252: 200, 372 ms

Sent:

```json
null
```

Answered:

```json
{
  "sourcingPriceInCents": 19900,
  "sourcingDiscountPriceInCents": 9900
}
```

<!-- facts:end -->

## What it does

Reads the price Fiverr charges buyers for its expert-sourcing feature, and a discounted price if one applies. rea's reading of the code shows the page stores both prices for display and only logs a warning if the call fails.

## What our machine does with it

Nothing in log sends this yet. It fired in the background during the recorded gig-setup inspect run, around step 244: type e1300 and step 246: type e252, from a category page that was also open. It has nothing to do with setting up a gig, so a future gig flow would ignore it.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. Fiverr's own page shrugs off a failure here, and so would a gig flow.

## Related

- Up: [fiverr](../README.md)
