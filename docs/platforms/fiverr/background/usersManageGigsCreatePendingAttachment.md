# usersManageGigsCreatePendingAttachment

<!-- facts:start · written by `log capture docs` from the run captures and rea. Not edited by hand. -->

| | |
| --- | --- |
| Domain | background |
| Kind | endpoint |
| doc_id | — |
| Path | `/users/manage_gigs/create_pending_attachment` |
| Sends | `file_path`, `bucket_name`, `attachment_name`, `file_data` |
| Reads | `result` |
| Called from | `runs/inspect/20261204T102201_/script251.js:1 uploadFilerr` |
| rea | `ev_c6df23f59726421985335bf6a75335efd13f712a111ac59cf673c5752aa547a7` |

Seen 2 time(s) in 1 run(s).

| Action | Our step | Times | Status | Took | After step start | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| inspect | upload: Don_video_no_watermark.mp4 handed to the file chooser | 1 | 200 | 448 ms | 3593 ms | — |
| inspect | scroll: +724px in 7 wheel steps (myuri), 329 ms | 1 | 200 | 435 ms | 232 ms | — |

### What it sent and what came back (the newest 2 from our runs)

Read from each run's own recording (rule 73), secrets and signed link tokens taken out. Kept in `~/.logCli/rea/clientFacts.json`, so it stays after the run is pruned.

**runs/inspect/20261204T102201_**, upload: Don_video_no_watermark.mp4 handed to the file chooser: 200, 448 ms

Sent:

```json
{
  "file_path": "gig/videos/ade4a104a4e7ed89741265b34ecb74f7-1796386072128/Don_video_no_watermark.mp4",
  "bucket_name": "fiverr-attachments",
  "attachment_name": "videos",
  "file_data": {
    "file_path": "gig/videos/ade4a104a4e7ed89741265b34ecb74f7-1796386072128/Don_video_no_watermark.mp4",
    "bucket_name": "fiverr-attachments",
    "etag": "18c4e775666dac44cd1c725e59cf0b3a",
    "attachment_name": "videos",
    "file_size": 1971424,
    "content_type": "video/mp4"
  }
}
```

Answered:

```json
{
  "result": "6b12ad1a81a3e0928cbf0511"
}
```

**runs/inspect/20261204T102201_**, scroll: +724px in 7 wheel steps (myuri), 329 ms: 200, 435 ms

Sent:

```json
{
  "file_path": "gig/videos/504f33d5a9289a7ec894f5514bf27968-1796387734577/log_launch_film_1080p.mp4",
  "bucket_name": "fiverr-attachments",
  "attachment_name": "videos",
  "file_data": {
    "file_path": "gig/videos/504f33d5a9289a7ec894f5514bf27968-1796387734577/log_launch_film_1080p.mp4",
    "bucket_name": "fiverr-attachments",
    "etag": "249c614d5e8f174534fa11bdb54f3c20",
    "attachment_name": "videos",
    "file_size": 21326250,
    "content_type": "video/mp4"
  }
}
```

Answered:

```json
{
  "result": "6b12b39e759bb6e3cdd20eff"
}
```

<!-- facts:end -->

## What it does

Registers an uploaded file with Fiverr before it is attached to a gig (`/users/<name>/manage_gigs/create_pending_attachment`). It sends where the file was stored, the bucket, the attachment type (videos) and the file's size and type. The answer is a pending attachment id; rea's reading shows the gig uploader calling it after the file upload and passing that id on.

## What our machine does with it

Nothing in log sends this yet: log's Fiverr platform only has `log fiverr session check`. It fired twice in the recorded gig-setup inspect run, once for each gallery video, just after the file was handed to the file chooser. A future gig flow would wait for the pending id, then use it in [usersManageGigsLinkPendingAttachments](usersManageGigsLinkPendingAttachments.md).

## What can go wrong

Both calls answered 200. 401 or 403 would mean the account is signed out or blocked, 429 rate limited (the governor backs off and the run stops, rule 94), and 5xx a fault on Fiverr's side. rea's reading shows an upload error goes to the uploader's error handler, so the file never gets a pending id and must not be linked.

## Related

- Up: [fiverr](../README.md)
