# attachmentsPolicy

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/attachments/policy` |
| Sends | `object_name`, `attachment_name` |
| Reads | `policy.s3_policy`, `policy.fiverr_policy` |
| Called from | `runs/inspect/20261204T102201_/script178.js:1 i0`, `runs/inspect/20261204T102201_/script533.js:2 31`, `runs/inspect/20261204T102201_/script32.js:1 tH`, `runs/inspect/20261204T102201_/script533.js:1 6` |
| rea | `ev_0dd43bb22cafede99227e3b9e6a60dcb2bb9f7578f35f0a92373f3727b9d7158` |

Seen 2 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | step 169: upload e1834 | 1 | 200 | 441 ms | 2066 ms | — |
| inspect | step 272: upload e615 | 1 | 200 | 408 ms | 2560 ms | — |

### What it sent and what came back (the newest 2 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, step 169: upload e1834: 200, 441 ms

Sent:

```json
{
  "object_name": "gig",
  "attachment_name": "videos"
}
```

Answered:

```json
{
  "policy": {
    "s3_policy": {
      "acl": "private",
      "AWSAccessKeyId": "<token>",
      "success_action_status": "201",
      "key": "gig/videos/ade4a104a4e7ed89741265b34ecb74f7/${filename}",
      "policy": "<token>",
      "signature": "<token>",
      "bucket_name": "fiverr-attachments",
      "guid": "ade4a104a4e7ed89741265b34ecb74f7",
      "client_uniq_id_prefix": "-",
      "action_url": "https://fiverr-attachments.s3-accelerate.amazonaws.com/"
    },
    "fiverr_policy": {
      "supported_file_types": [],
      "unsupported_file_types": [],
      "max_file_size": 1073741824,
      "supported_formats": [],
      "unsupported_formats": []
    }
  }
}
```

**runs/inspect/20261204T102201_**, step 272: upload e615: 200, 408 ms

Sent:

```json
{
  "object_name": "gig",
  "attachment_name": "videos"
}
```

Answered:

```json
{
  "policy": {
    "s3_policy": {
      "acl": "private",
      "AWSAccessKeyId": "<token>",
      "success_action_status": "201",
      "key": "gig/videos/504f33d5a9289a7ec894f5514bf27968/${filename}",
      "policy": "<token>",
      "signature": "<token>",
      "bucket_name": "fiverr-attachments",
      "guid": "504f33d5a9289a7ec894f5514bf27968",
      "client_uniq_id_prefix": "-",
      "action_url": "https://fiverr-attachments.s3-accelerate.amazonaws.com/"
    },
    "fiverr_policy": {
      "supported_file_types": [],
      "unsupported_file_types": [],
      "max_file_size": 1073741824,
      "supported_formats": [],
      "unsupported_formats": []
    }
  }
}
```

<!-- facts:end -->

## What it does

Asks Fiverr for permission to upload a file before the upload starts. The page posts what the file is for (a gig video in the recording) and Fiverr answers with a short-lived signed upload form for its file storage plus the file rules, such as the largest file size allowed. The browser then sends the file straight to that storage. rea did not find the exact code that sends this; the call is read from the request itself.

## What our machine does with it

Nothing in log sends this yet. It fired during the recorded gig-setup inspect run right after the gallery video uploads (step 169: upload e1834 and step 272: upload e615). A future gig flow would wait for its 200 before it treats a video upload as started, because without it the file has nowhere to go.

## What can go wrong

Both calls were 200. 401 or 403 would mean the session is signed out or the account is blocked, 429 that Fiverr is rate limiting (the governor backs off and the run stops, rule 94), and a 5xx a fault on Fiverr's side. The signed upload form also runs out after a while, so an upload that starts late can be refused by the storage even though this call worked.

## Related

- Up: [fiverr](../README.md)
