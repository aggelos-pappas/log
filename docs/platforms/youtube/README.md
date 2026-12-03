# YouTube

Made by `log new platform youtube`. YouTube is a platform of its own: every command is `log youtube <command> …`, and each one is an MCP tool named `youtube<Command>`.

## What is here

| Part | Where |
| --- | --- |
| The accounts | The account store `socialAccounts` with platform `YOUTUBE` |
| The session (find the account, its gate, its engine, the answer back to the account store) | `src/youtube/account/session`, on the shared `src/platformKit/session` |
| The commands | `src/cli/youtube/index.ts`: `log youtube session check` (MCP `youtubeSessionCheck`), `log youtube post` (MCP `youtubePost`, `youtubePostLive`), `log youtube delete` (MCP `youtubeDelete`, `youtubeDeleteLive`), `log youtube cookies save` (terminal only) |
| Deleting | The flow `youtubeDelete` (`src/browser/flow/definitions/youtubeDelete.json`), run in the account's own browser by `log youtube delete --live`: the video's edit page, Options, Delete, Tab and Space to tick "I understand", Delete forever. |
| Posting | The flow `youtubePublish` (`src/browser/flow/definitions/youtubePublish.json`, MCP `youtubePublish`, `youtubePublishLive`), run in the account's own browser. `log youtube post --live` publishes through it, so YouTube Studio's own page makes the BotGuard-signed calls. |
| The engine | `python/youtubeApi/engine.py`, on the shared `python/platformKit/engine.py`; each account's governor is under `~/.logCli/youtube/<account>`. It signs the reads (session check, cookies save) with SAPISIDHASH; it does not post (BotGuard, below). |
| The client | log's own: `python/youtubeApi` (`transport.py`, `studio.py`, `upload.py`, `metadata.py`), curl_cffi with the browser identity of `python/identity/browserIdentity.py`, reading YouTube Studio's own endpoints with the account's cookies. No Data API. |

## Signing in

- `log sessions signIn --account <a> --platform youtube` opens the account's own browser on studio.youtube.com; the owner signs in to Google there, and the session is saved when the browser closes (only once YouTube's sign-in cookies are in it).
- `log youtube cookies save --account <a>` (terminal) reads a studio.youtube.com request copied as cURL from Chrome's DevTools off the clipboard, checks it with Studio and saves it.

## The calls, from the recording

Recorded with `log inspect` on Deep Archive Films (UCO06ZjxLTpCi3fBqaOF4u3A), 2026-12-03, run `20261203T192353_deepArchiveFilms`: one private test upload, every details question answered, then deleted.

| Step | Call | What is sent | What decides |
| --- | --- | --- | --- |
| Config | `GET https://studio.youtube.com/` | the cookies | The page's ytcfg: `CHANNEL_ID`, `DATASYNC_ID` (its first part is the user session id), `INNERTUBE_CONTEXT_CLIENT_VERSION`, `SESSION_INDEX`, `VISITOR_DATA`. A redirect to accounts.google.com is `sessionDead` (loggedOut). |
| Session check | `POST /youtubei/v1/creator/get_creator_channels` | `channelIds: [CHANNEL_ID]` | The channel's `title` in `channels[0]`. |
| Upload start | `POST https://upload.youtube.com/upload/studio?authuser=0` | `x-goog-upload-command: start`, `-protocol: resumable`, `-file-name`, `-header-content-length`; body `{"frontendUploadId":"innertube_studio:<UUID>:0"}` | `x-goog-upload-status: active`, `x-goog-upload-url`, `x-goog-upload-header-scotty-resource-id`, chunk granularity 262144. |
| Bytes | `POST <x-goog-upload-url>` | `x-goog-upload-command: upload` per 8 MB chunk, `upload, finalize` on the last, `x-goog-upload-offset` | `x-goog-upload-status: final`. Not in the recording: the HAR keeps no request this large; this is Google's resumable protocol as the start answer sets it up. |
| Create | `POST /youtubei/v1/upload/createvideo` | `channelId`, `resourceId.scottyResourceId.id`, `frontendUploadId`, `initialMetadata` (title, privacy PRIVATE, isDraft), `contentLevelProtection`, `presumedShort` | `videoId`. |
| Each field | `POST /youtubei/v1/video_manager/metadata_update` | `encryptedVideoId`, `flowType: MDE_FLOW_TYPE_UPLOAD`, and one of: `title.newTitle`; `description.newDescription`; `madeForKids.newMfk: MDE_MADE_FOR_KIDS_TYPE_NOT_MFK`; `alteredContent.newCreatorDisclosedHasAlteredContent: MDE_HAS_ALTERED_CONTENT_YES`; `privacyState.newPrivacy` with `draftState: REMOVE_DRAFT_STATE` (Save) | `overallResult.resultCode: UPDATE_SUCCESS`. |
| Delete | `POST /youtubei/v1/video/delete` | `videoId` | `success: true`, then `creator/check_creator_bulk_delete` answers `BULK_ACTION_STATUS_DONE`. Recorded in inspect `20261203T205029_deepArchiveFilms`; `log youtube delete` runs it through the `youtubeDelete` flow. |

Every innertube call carries `authorization: SAPISIDHASH <ts>_<sha1> SAPISID1PHASH … SAPISID3PHASH …`, each `sha1("<user session id> <ts> <cookie> https://studio.youtube.com")` with `_u` appended, over `SAPISID`, `__Secure-1PAPISID` and `__Secure-3PAPISID`; `x-goog-authuser`, `x-origin`, `x-youtube-client-name: 62`, `x-youtube-client-version`, and `x-youtube-delegation-context` (the channel id in a small protobuf, base64). The header was checked byte for byte against the recorded one.

Studio's altered content question reads "Yes, AI was used" / "No, AI wasn't used" (Show advanced settings).

## Why the cookie engine can't post, and the browser does

Studio sends `context.request.attestationResponseData` (a BotGuard challenge and answer made in the page), with `sessionInfo` and `eats`, on `createvideo` and every `metadata_update`. The cookie engine can't make a BotGuard answer, and log never forges one (it is an anti-bot control). Two `--live` cookie posts on 2026-12-03 (Deep Archive Films, private) got as far as `createvideo`: the upload start answered `active`, the bytes were taken, and `createvideo` answered HTTP 200 with an empty answer (only `responseContext`, no `videoId`, no error). The body was the recorded one field for field, so the missing attestation is the cause.

So posting runs the `youtubePublish` flow in the account's own browser (gated and headed like every run, rules 11, 12 n/a for no-proxy, 15-17, 35): it drives Studio's real upload UI (Select files, title, description, made for kids No, altered content "Yes, AI was used", Next ×3, Private, Save), and Studio's own page makes the signed calls with its real BotGuard answer. The flow reads the internal API (rule 73): `upload/createvideo` must answer a `videoId`, and the Save `metadata_update` must answer `overallResult.resultCode: UPDATE_SUCCESS`.

## What the browser publish does not do yet

- Only the recorded choices: `--visibility private`, the account's default channel, a normal video (not a Short), and altered content disclosed ("Yes, AI was used", so `--alteredContent` is required). Unlisted, public, `--short`, another `--channel`, and "No, AI wasn't used" aren't recorded, so they are refused (`youtubeFieldNotRecorded`). Record each with `log inspect` to add it (rule 29).
- Tags and made for kids yes aren't recorded either: `--tags` and `--madeForKids yes` are refused.

## Deleting a video

`log youtube delete --account <a> --id <videoId> --live --approvedBy <who>` deletes one video for good, in the account's own browser. In "Permanently delete this video?" the mouse can't land on the "I understand" checkbox (the point it aims at is off the page: `the point is on nothing`, inspect steps 06 and 16), so the flow presses Tab, which focuses it, and Space, which ticks it and enables Delete forever (steps 27-28). If it isn't ticked, Delete forever stays disabled and the flow stops with nothing deleted. The flow reads `video/delete`'s answer: `success: true` (rule 73).

## Related

- Up: [All use cases](../../useCases/README.md)
- Flows: [youtubePublish](flows/youtubePublish.md) · [youtubeDelete](flows/youtubeDelete.md)
- [Posting a video on YouTube](../../useCases/youtube/post.md) · [Deleting a video on YouTube](../../useCases/youtube/delete.md) · [YouTube spec](../../specs/youtube.md) · [YouTube guide](../../guides/youtube.md)
- Across: [TikTok](../tiktok/README.md) · [Instagram](../instagram/README.md)
