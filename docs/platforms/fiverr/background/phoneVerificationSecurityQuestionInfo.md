# phoneVerificationSecurityQuestionInfo

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/phone_verification/security_question_info` |
| Sends | — |
| Reads | `should_define`, `questions`, `defined_question` |
| Called from | `runs/inspect/20261204T102201_/script302.js:1 Nu`, `runs/inspect/20261204T102201_/script255.js:1 tW`, `runs/inspect/20261204T102201_/script302.js:1 NB` |
| rea | `ev_90f25515d45e726b41ecf5374289465962ba8fb22c5bb6d54df35685e333e141` |

Seen 1 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 1 | 200 | 393 ms | 294929 ms | — |

### What it sent and what came back (the newest 1 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 393 ms

Sent:

```json
null
```

Answered:

```json
{
  "should_define": true,
  "questions": [
    {
      "key": "first_school",
      "question": "What was the name of your elementary school?"
    },
    {
      "key": "first_pet",
      "question": "What was the name of your first pet?"
    },
    {
      "key": "childhood_nickname",
      "question": "What was your childhood nickname?"
    },
    {
      "key": "city_parents_meet",
      "question": "In what city did your parents meet?"
    },
    {
      "key": "childhood_friend_name",
      "question": "What is the name of your favorite childhood friend?"
    }
  ],
  "defined_question": ""
}
```

<!-- facts:end -->

## What it does

Reads whether the account still has to choose a security question, and the list of questions it can pick from. rea's reading of the code shows the verification pages load it and log an error if it fails.

## What our machine does with it

Nothing in log sends this yet. It fired once near the end of the recorded gig-setup inspect run, on Fiverr's account verification page. A future flow could read `should_define` from it to tell whether a security question is still missing; log does not set one.

## What can go wrong

Only 200 was seen. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
