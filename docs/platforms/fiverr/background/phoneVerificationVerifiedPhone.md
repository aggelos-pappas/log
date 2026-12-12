# phoneVerificationVerifiedPhone

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/phone_verification/verified_phone` |
| Sends | — |
| Reads | `country`, `dial_code`, `country_code` |
| Called from | `runs/inspect/20261204T102201_/script302.js:1 statement`, `runs/inspect/20261204T102201_/script255.js:1 26296`, `runs/inspect/20261204T102201_/script302.js:1 NR` |
| rea | `ev_c3539f9ae44eebe84a7368922c8a63f9850a5b3b46ffe666550c78195bad70c4` |

Seen 1 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 1 | 200 | 376 ms | 294926 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 376 ms

Sent:

```json
null
```

Answered:

```json
{
  "country": null,
  "dial_code": null,
  "country_code": null
}
```

<!-- facts:end -->

## What it does

Asks Fiverr whether the signed-in account has a verified phone (`GET /phone_verification/verified_phone`). rea's reading shows the web client's phone-verification module fetching it, logging "Failed to get verified phone" if it fails. The answer is the phone's country, dial code and country code.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired once during the recorded gig-setup inspect run, between named steps. In that run all three fields came back empty, meaning no verified phone was on file. A future gig flow could read it to know whether Fiverr will ask for phone verification.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
