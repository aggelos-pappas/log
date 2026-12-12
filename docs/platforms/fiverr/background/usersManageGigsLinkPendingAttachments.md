# usersManageGigsLinkPendingAttachments

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/users/manage_gigs/link_pending_attachments` |
| Sends | `attachment_name`, `pending_attachment_ids`, `file_name` |
| Reads | `id` |
| Called from | `runs/inspect/20261204T102201_/script251.js:1 H` |
| rea | `ev_b4afd273eda5616c3296383092c2f6c426a79ff8333eae392b74e6d8811a308f` |

Seen 2 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | POST 0 /v3/relay (0 ms) | 1 | 200 | 470 ms | 3 ms | — |
| inspect | scroll: +724px in 7 wheel steps (myuri), 329 ms | 1 | 200 | 457 ms | 691 ms | — |

### What it sent and what came back (the newest 2 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, POST 0 /v3/relay (0 ms): 200, 470 ms

Sent:

```json
{
  "attachment_name": "videos",
  "pending_attachment_ids": [
    "6b12ad1a81a3e0928cbf0511"
  ],
  "file_name": "Don_video_no_watermark.mp4"
}
```

Answered:

```json
{
  "id": "<id:1>"
}
```

**runs/inspect/20261204T102201_**, scroll: +724px in 7 wheel steps (myuri), 329 ms: 200, 457 ms

Sent:

```json
{
  "attachment_name": "videos",
  "pending_attachment_ids": [
    "6b12b39e759bb6e3cdd20eff"
  ],
  "file_name": "log_launch_film_1080p.mp4"
}
```

Answered:

```json
{
  "id": "<id:2>"
}
```

<!-- facts:end -->

## What it does

Attaches an already uploaded file to a gig (`POST /users/<name>/manage_gigs/<gig>/link_pending_attachments`). It sends the attachment type, the pending id from [usersManageGigsCreatePendingAttachment](usersManageGigsCreatePendingAttachment.md) and the file name. The answer is the attachment's id; rea's reading shows this exact call.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired twice in the recorded gig-setup inspect run, once for each gallery video, right after its pending id came back. A future gig flow would wait for the returned id to confirm the video is on the gig.

## What can go wrong

Both calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. A pending id that was never created would leave the video off the gig.

## Related

- Up: [fiverr](../README.md)
