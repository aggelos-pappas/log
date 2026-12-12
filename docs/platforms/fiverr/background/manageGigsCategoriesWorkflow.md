# manageGigsCategoriesWorkflow

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/manage_gigs/categories/workflow` |
| Sends | — |
| Reads | `steps`, `validations.min_title_length`, `validations.max_title_length`, `validations.max_description_length`, `validations.max_number_of_steps`, `validations.min_package_price`, `template` |
| Called from | `runs/inspect/20261204T102201_/script246.js:1 eR`, `runs/inspect/20261204T102201_/script246.js:1 anonymous`, `runs/inspect/20261204T102201_/script178.js:1 aX`, `runs/inspect/20261204T102201_/script246.js:1 e2` |
| rea | `ev_8451c930d403c6e3481e30ebf2eaf62dedb108611af4c66e8d209bc076fb0e67` |

Seen 5 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 37: snapshot | 1 | 200 | 382 ms | 61930 ms | — |
| inspect | step 111: click e269 | 1 | 200 | 386 ms | 3512 ms | — |
| inspect | scroll: +759px in 7 wheel steps (myuri), 156 ms | 1 | 200 | 407 ms | 4869 ms | — |
| inspect | step 245: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 366 ms | 2393 ms | — |
| inspect | step 247: goto /users/<name:1>/manage_gigs/make-a-launch-video-for-your-saas-product/edit | 1 | 304 | 803 ms | 1780 ms | — |

### What it sent and what came back (the newest 3 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 37: snapshot: 200, 382 ms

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
  "steps": [],
  "validations": {
    "min_title_length": 1,
    "max_title_length": 50,
    "max_description_length": 200,
    "max_number_of_steps": 10,
    "min_package_price": 100
  },
  "template": []
}
```

**runs/inspect/20261204T102201_**, step 111: click e269: 200, 386 ms

Sent:

```json
null
```

Answered:

```json
{
  "steps": [],
  "validations": {
    "min_title_length": 1,
    "max_title_length": 50,
    "max_description_length": 200,
    "max_number_of_steps": 10,
    "min_package_price": 100
  },
  "template": []
}
```

**runs/inspect/20261204T102201_**, scroll: +759px in 7 wheel steps (myuri), 156 ms: 200, 407 ms

Sent:

```json
null
```

Answered:

```json
{
  "steps": [
    {
      "id": "<id:1>",
      "title": "Scriptwriting",
      "description": "I'll create the video script according to your style requirements, preferences, and brand guidelines.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": true,
      "enable_meeting_by_default": false
    },
    {
      "id": "<id:2>",
      "title": "Voice over recoding",
      "description": "I'll record a voice-over according to the script.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": true,
      "enable_meeting_by_default": false
    },
    {
      "id": "<id:3>",
      "title": "Sourcing/production",
      "description": "I'll source or produce your media assets according to the script.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": true,
      "enable_meeting_by_default": false
    },
    {
      "id": "<id:4>",
      "title": "Add motion graphics",
      "description": "I'll add elements to the video, such as graphics, typography, and illustrations.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": false,
      "enable_meeting_by_default": false
    },
    {
      "id": "<id:5>",
      "title": "Add subtitles",
      "description": "I'll provide captions and subtitles for your video.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": false,
      "enable_meeting_by_default": false
    },
    {
      "id": "<id:6>",
      "title": "Music & sound design",
      "description": "I'll add music and sound effects to your video.",
      "global": false,
      "visible": true,
      "enable_buyer_review_by_default": true,
      "enable_meeting_by_default": false
    },
    "… 8 more"
  ],
  "validations": {
    "min_title_length": 1,
    "max_title_length": 50,
    "max_description_length": 200,
    "max_number_of_steps": 10,
    "min_package_price": 100
  },
  "template": [
    "61766f74dfa8803a794b5dc0",
    "61766f74dfa8803a794b5dc1",
    "61766f74dfa8803a794b5dc2",
    "61766f74dfa8803a794b5dc3",
    "61766f74dfa8803a794b5dc4",
    "61766f74dfa8803a794b5dc5",
    "… 2 more"
  ]
}
```

<!-- facts:end -->

## What it does

Reads the workflow-step settings for a gig category: any steps already there, a template, and limits such as the longest step title and description and the most steps allowed. rea's reading of the code shows the gig editor uses it for the custom workflow steps on the description page.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run alongside the work-process call each time the gig editor loaded a category (step 37: snapshot, step 111: click e269, a scroll, and steps 245 and 247). A future gig flow that adds workflow steps would read these limits before typing.

## What can go wrong

Seen as 200, and 304 on reloads when nothing had changed. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side.

## Related

- Up: [fiverr](../README.md)
