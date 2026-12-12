# Flow: `youtubeDelete`

Delete one of the account's own YouTube videos for good from its YouTube Studio edit page: Options, Delete, then in "Permanently delete this video?" Tab to the "I understand" checkbox and Space to tick it (the mouse can't land on it), then Delete forever. Reads the internal API: video/delete must answer success true (rule 73). Deletes on YouTube (--live); there is no undo.

Built by `log flow fromInspect` from the recording `~/.logCli/runs/inspect/20261203T205029_deepArchiveFilms` (account deepArchiveFilms). Run it on any account with `log flow run youtubeDelete --account <a> --live`, or over MCP as the tool `youtubeFlowDelete` (rule 31).

## Params

- `videoId` (text): the video's id (the 11 characters after watch?v= or in its Studio link); log youtube delete fills it from --id

## Steps

| # | Step | Does | Confirmed by | YouTube must answer (rule 73) | Recorded |
| --- | --- | --- | --- | --- | --- |
| 1 | `s01_gotoEdit` | open `https://studio.youtube.com/video/{videoId}/edit` | — | — | 22_gotoHttpsStudioYoutube, 7000 ms |
| 2 | `s02_dwell` | dwell "2-4" | — | — | 23_wait3s, 3000 ms |
| 3 | `s03_clickOptions` | click button "Options" | — | — | 24_clickroleButtonOptions, 3000 ms |
| 4 | `s04_clickDelete` | click menuitem "Delete" | — | — | 25_clickE493, 3000 ms |
| 5 | `s05_dwell` | dwell "2-3" | — | — | 26_wait3s, 3000 ms |
| 6 | `s06_pressTab` | press "Tab" | — | — | 27_pressTab, 1000 ms |
| 7 | `s07_pressSpace` | press "Space" | — | — | 28_pressSpace, 1000 ms |
| 8 | `s08_deleteForever` | click button "Delete forever" | `youtubeiV1VideoDelete` | `youtubeiV1VideoDelete` 2xx: `success` = `true` | 41_clickroleButtonDeleteForever, 3000 ms |

## Machine

```mermaid
stateDiagram-v2
  [*] --> s01_gotoEdit
  s01_gotoEdit --> s02_dwell
  s01_gotoEdit --> failed
  s02_dwell --> s03_clickOptions
  s02_dwell --> failed
  s03_clickOptions --> s04_clickDelete
  s03_clickOptions --> failed
  s04_clickDelete --> s05_dwell
  s04_clickDelete --> failed
  s05_dwell --> s06_pressTab
  s05_dwell --> failed
  s06_pressTab --> s07_pressSpace
  s06_pressTab --> failed
  s07_pressSpace --> s08_deleteForever
  s07_pressSpace --> failed
  s08_deleteForever --> done: youtubeiV1VideoDelete
  s08_deleteForever --> failed
  done --> [*]
```
