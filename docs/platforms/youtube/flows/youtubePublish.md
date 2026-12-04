# Flow: `youtubePublish`

Publish one video from YouTube Studio's upload UI, in the account's own browser, so Studio's own page makes the BotGuard-signed createvideo and metadata_update calls that the cookie engine can't. Select files hands the file to the chooser; the title and description are typed; made for kids No; altered content Yes, AI was used; visibility Private; Save. Reads the internal API: upload/createvideo answers a videoId, and the Save metadata_update answers UPDATE_SUCCESS (rule 73). Writes on YouTube (--live).

Built by `log flow fromInspect` from the recording `~/.logCli/runs/inspect/20261203T192353_deepArchiveFilms` (account deepArchiveFilms). Run it on any account with `log flow run youtubePublish --account <a> --live`, or over MCP as the tool `youtubeFlowPublish` (rule 31).

## Params

- `channelId` (text): the channel's id (UC...), which the upload URL opens Studio on; log youtube post fills it from the session check
- `video` (file): the video file, uploaded through button "Select files"
- `title` (text): the video's title, typed into the title box
- `description` (text): the video's description, typed into the description box

## Steps

| # | Step | Does | Confirmed by | YouTube must answer (rule 73) | Recorded |
| --- | --- | --- | --- | --- | --- |
| 1 | `s01_gotoUpload` | open `https://studio.youtube.com/channel/{channelId}/videos/upload?d=ud` | — | — | 01_gotoHttpsStudioYoutube, 4000 ms |
| 2 | `s02_uploadSelectFiles` | upload button "Select files" with `{video}` | `youtubeiV1UploadCreatevideo` | `youtubeiV1UploadCreatevideo` 2xx: `videoId` is present | 03_uploadroleButtonSelectFiles, 13000 ms |
| 3 | `s03_fillTitle` | fill textbox "Add a title that describes your video (type @ to mention a channel)" with `{title}` | — | — | 04_fillroleTextboxAddA, 3000 ms |
| 4 | `s04_fillDescription` | fill textbox "Tell viewers about your video (type @ to mention a channel)" with `{description}` | — | — | 05_fillroleTextboxTellViewers, 3000 ms |
| 5 | `s05_madeForKidsNo` | click radio "No, it's not made for kids" | — | — | 06_clickroleRadioNoIt, 2000 ms |
| 6 | `s06_showAdvanced` | click button "Show advanced settings" | — | — | 07_clickroleButtonShowAdvanced, 2000 ms |
| 7 | `s07_alteredContentYes` | click radio "Yes, AI was used" | — | — | 09_clickroleRadioYesAi, 2000 ms |
| 8 | `s08_nextDetails` | click button "Next" | — | — | 10_clickroleButtonNext, 2000 ms |
| 9 | `s09_nextMonetisation` | click button "Next" | — | — | 11_clickroleButtonNext, 2000 ms |
| 10 | `s10_nextChecks` | click button "Next" | — | — | 12_clickroleButtonNext, 2000 ms |
| 11 | `s11_visibilityPrivate` | click radio "Private" | — | — | 13_clickroleRadioPrivate, 2000 ms |
| 12 | `s12_save` | click button "Save" | `youtubeiV1VideoManagerMetadataUpdate` | `youtubeiV1VideoManagerMetadataUpdate` 2xx: `overallResult.resultCode` = `"UPDATE_SUCCESS"` | 14_clickroleButtonSave, 3000 ms |

## Machine

```mermaid
stateDiagram-v2
  [*] --> s01_gotoUpload
  s01_gotoUpload --> s02_uploadSelectFiles
  s01_gotoUpload --> failed
  s02_uploadSelectFiles --> s03_fillTitle: youtubeiV1UploadCreatevideo
  s02_uploadSelectFiles --> failed
  s03_fillTitle --> s04_fillDescription
  s03_fillTitle --> failed
  s04_fillDescription --> s05_madeForKidsNo
  s04_fillDescription --> failed
  s05_madeForKidsNo --> s06_showAdvanced
  s05_madeForKidsNo --> failed
  s06_showAdvanced --> s07_alteredContentYes
  s06_showAdvanced --> failed
  s07_alteredContentYes --> s08_nextDetails
  s07_alteredContentYes --> failed
  s08_nextDetails --> s09_nextMonetisation
  s08_nextDetails --> failed
  s09_nextMonetisation --> s10_nextChecks
  s09_nextMonetisation --> failed
  s10_nextChecks --> s11_visibilityPrivate
  s10_nextChecks --> failed
  s11_visibilityPrivate --> s12_save
  s11_visibilityPrivate --> failed
  s12_save --> done: youtubeiV1VideoManagerMetadataUpdate
  s12_save --> failed
  done --> [*]
```
