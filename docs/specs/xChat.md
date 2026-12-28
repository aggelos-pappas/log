---
title: "X Chat"
---

# X Chat

X Chat is X's encrypted DM inbox, separate from the old DM API. log reads it only through its own engine and vendored twikit, with the account's PIN from its account row, uses it to keep cold dms away from people the owner already talks to, and treats a reaction or a read receipt as a follow-up to send. Rules 87, 88 and 100.

## Prior conversations

### REQ-XCHAT-01: A dm queue check reads the account's X Chat inbox

`log twitter queue check` on a queue with pending dms reads the account's own X Chat inbox through the engine (`xchatContacts`: every conversation's participants other than the account). Rule 87.

Checked by: code and SubQ

### REQ-XCHAT-02: A pending dm to someone already in a conversation is dropped

Every pending dm whose recipient is already in an X Chat conversation with the account is set to skipped with the reason `priorConversation`, and the queue is saved. Rule 87.

Checked by: code and SubQ

### REQ-XCHAT-03: A failed X Chat read refuses the check

When the X Chat inbox cannot be read, the check is refused (`xChatCheckFailed`) rather than passing the dms through unchecked. Rule 87.

Checked by: code and SubQ

### REQ-XCHAT-04: --skipXChatCheck is the only way past it

The X Chat drop is skipped only with `--skipXChatCheck`, which is used only when the owner asks. Rule 87.

Checked by: code and SubQ

## Reading X Chat

### REQ-XCHAT-05: X Chat is unlocked with the account's PIN from its account row

The account's X Chat PIN is read from its row in the local account store (`socialAccounts.messengerPin`, through `loginSecrets`) and handed to the engine only as a file in the run's private folder; the engine unlocks the account's keys with it (`unlock_xchat`) before decrypting. Rule 88.

Checked by: code and SubQ

### REQ-XCHAT-06: The PIN is saved only from a masked prompt, after it unlocks

`log twitter chat pin` asks for the PIN twice in a masked Clack prompt, checks it opens the account's keys through the engine (`xchatUnlock`), and only then saves it to the account's row. It is never printed. Rule 88.

Checked by: code and SubQ

### REQ-XCHAT-07: A person's old DM thread and X Chat thread are one conversation

`log twitter dms` merges a person's old DM thread and X Chat thread into one row, and `--with <handle>` reads both into one timeline. Rule 88.

Checked by: code and SubQ

## Follow-ups

### REQ-XCHAT-08: A reaction as their last event is a follow-up

When someone's last event in a thread is a reaction to the owner's message, it is not a reply waiting on him: it is listed as a follow-up to send. Rule 100.

Checked by: code and SubQ

### REQ-XCHAT-09: A read receipt past the owner's last message is a follow-up

When the owner sent last and their read marker (the old DM API's `last_read_event_id`, or X Chat's read-marker events) is at or past his last message, the thread is marked `openedByThem` and listed as a follow-up to send. Rule 100.

Checked by: code and SubQ

### REQ-XCHAT-10: --waiting lists the follow-ups apart

`log twitter dms --waiting` lists the people waiting on a reply, and lists the follow-ups apart from them; with `--json` they are in `followUps`. Rule 100.

Checked by: code and SubQ

### REQ-XCHAT-11: twikit sends in X Chat the way X Chat's own app does

`vendor/twikit` sends an X Chat message as X Chat's engine (`dm-core`) does, read from its own code (rule 151). `xchat_latest_key` reads the conversation's key change events with `GetInboxPageConversationDataQuery` and opens its newest key with chat-xdk's `extract_conversation_keys`. `upload_xchat_media` encrypts the file with `encrypt_stream`, starts the upload with `InitializeXChatMediaUploadMutation`, POSTs the parts as `application/octet-stream` to the conversation's `xchat_media` path on ton.x.com with `concurrent=true`, the `resumeId` and a `partNumber` from 0, and closes it with `FinalizeXChatMediaUploadMutation`; an error in either answer, or a part answered 400 or more, raises. `send_xchat_message` encrypts with `encrypt_message` under that key and sends `SendMessageCreateMutation` with the payload's `message_id`, `encrypted_content` and `encoded_event_signature`, raising when X answers no `encoded_message_event`. `send_xchat_voice` uploads the audio and sends it as the one attachment, media type `XCHAT_MEDIA_AUDIO` (4) with `duration_millis`. The operations are in `client/gql.py` (`XCHAT_SEND_MESSAGE_CREATE`, `XCHAT_INITIALIZE_MEDIA_UPLOAD`, `XCHAT_FINALIZE_MEDIA_UPLOAD`). Rule 151.

Checked by: code and SubQ

### REQ-XCHAT-12: A dm can go to an X Chat group

`planSend` in `src/twitter/post/send/client.ts` accepts, for a dm only, a target that is an X Chat group id (`g` and digits); any other action, and any other non-digit target, is refused `userIdInvalid`. The dm command in `src/cli/twitter/helpers/send.ts` reads the account's saved PIN for a group target, refuses `xchatPinMissing` without one, and passes it to the engine as `chatPin`. In `python/twitterApi/engine.py` a dm whose `userId` is a group id goes to `xchat_group_text`, which opens X Chat with `xchat_read_keys` when it isn't open and sends the text with `client.send_xchat_message`. The voice check, a queued dm's changed-context check and the evidence for both read the group's own chat: `xChatWho` in `src/twitter/dm/person/client.ts` turns a group id into the conversation and never into a person's user id, so a group the owner already talks in isn't read as a first message to a stranger. A queued dm to a group is refused `xchatPinMissing` before X is asked when no PIN is saved. `xchat_voice` takes a group id as the conversation. `send_xchat_voice` in twikit makes one message id and passes it to both `upload_xchat_media` (as Initialize's `message_id`) and `send_xchat_message`, which signs the message under it through chat-xdk's `encrypt_message(message_id=...)` and refuses a payload signed under any other id. `initialize_xchat_media_upload` sends no content type. `upload_xchat_media` posts each part as `application/octet-stream` to the `resume_upload_url` Initialize answered (with `partNumber`) when it is on ton.x.com, else to the media URL with `concurrent`, `resumeId` and `partNumber`, carrying the bearer, a Cookie of `auth_token` and `ct0` and the CSRF token. Rule 153.

Checked by: code and SubQ

### REQ-XCHAT-13: Everyone in the inbox list is named

`name_people` in `python/twitterApi/engine.py` runs on the threads the inbox shows, in `synced_inbox` and `inbox`: every person with a numeric id and no handle is named from a handle any stored conversation already has, the old DM users, or `handle_of` (X's user lookup through the account's one session), and the names it finds are kept with `remember_handles`. `handle_of` keeps no failed lookup, and twikit's `User` reads `name` and `screen_name` from the answer's `core` block when `legacy` has none. Rule 154.

Checked by: code and SubQ

### REQ-XCHAT-14: A dm X refuses on the old route goes through X Chat, starting the chat when there is none

X answers the old DM send (`send_dm`) with code 349, "You cannot send messages to this user", for people whose messages now live in X Chat. For a dm with a saved PIN, the engine then sends it through X Chat instead (`xchat_direct_text` in `python/twitterApi/engine.py`), as X's own app does: the conversation id is the two user ids sorted and joined by a colon, the key is the conversation's newest (`xchat_latest_key`), and the message goes out with `send_xchat_message`. When the two have no encrypted conversation yet, `start_xchat_conversation` in `vendor/twikit/twikit/client/client.py` starts one first, the way the app's `AddEncryptedConversationKeysMutation` does: it reads both people's registered public keys, has chat-xdk make, wrap and sign a fresh conversation key (`prepare_conversation_key_change`), posts it (`add_xchat_conversation_keys` in `gql.py`) and keeps the key. Someone with no X Chat public key registered can't be reached this way and the send fails saying so. A person reached through X Chat once is sent that way for the rest of the engine's life (`XCHAT_DIRECT`), so later lines of the same draft don't try the refused route again. Any other refusal still stops the send (rule 94). The dm command passes the saved PIN for every dm, and refuses `xchatPinMissing` only for a group. A queue's dm items do the same: the queue run passes the saved PIN with each dm (`dmPin` in `src/cli/twitter/helpers/queue.ts`), so an X Chat contact the old route answers 349 for is reached through X Chat instead of skipped as DMs closed. The owner, 2026-12-03: X refused every one-to-one dm from the account with 349.

Checked by: code and SubQ

### REQ-XCHAT-15: A dm with a video or picture goes through X Chat as an attachment

A dm with a file to someone whose messages live in X Chat (in `XCHAT_DIRECT`, or the old route answered 349 with a saved PIN) goes through X Chat with the file, the way X's chat app sends one. Before this the engine re-raised the 349 whenever the dm had media, so a video to an X Chat contact never went out. `xchat_direct_text` in `python/twitterApi/engine.py` sends the first file with `send_xchat_media` in `vendor/twikit/twikit/client/client.py`, which makes one message id, uploads the file under it with `upload_xchat_media` (encrypted with the conversation key, as a voice note is) and sends it as the message's one media attachment with the line's text alongside. The attachment's `media_type` is X Chat's `MediaType` from `xchat_media_shape`: 1 image, 2 gif, 3 video, 4 audio, 5 any other file; its `width` and `height` come from `media_size` in `python/platformKit/media.py` (ffprobe, 0 when it can't tell) and a video's or audio's `duration_millis` from `mp4_duration_ms`. Later lines of the draft go as text. A `.pdf` is taken on a dm to one person only (`DM_MEDIA_KINDS` in `src/twitter/post/send/client.ts`, up to 25 MB, which is log's own limit): it never tries the old route, which uploads every file as a picture, but goes straight to X Chat as a file (`only_xchat_carries` in `python/twitterApi/engine.py`). A post, a reply, a quote and an X Chat group refuse it. The owner, 2026-12-28: a report has to go out as a pdf. The owner, 2026-12-04: a 26 s video to an X Chat contact was refused 349 on the old route, then went out this way with all seven lines.

Checked by: code and SubQ

### REQ-XCHAT-16: A catch-up never takes the live watcher's keys

The live watch and every inbox read share one twikit client. `unlock_xchat` keeps the unlocked chat when the same PIN already opened it, so a read never swaps an empty one in under the watch; it unlocks again only for another PIN, for `fresh` (the PIN check of `log twitter chat pin`), or after X shows a new version of the account's own key. A swapped chat is given every signing key already known. `_xchat_keep_signers` adds to the known signing keys and always sets all of them, so one read never forgets another's. Every conversation key opened is kept, and `_xchat_with_held_key` opens a message with it when chat-xdk's own one-key cache can't. A pushed key change is kept the moment it lands. A live message whose key isn't held reads that one chat's keys (`_xchat_refresh_keys`), then the key changes it misses.

Checked by: code and SubQ

### REQ-XCHAT-17: A message that doesn't open is kept, named and tried within a bound

A message that doesn't open keeps its encrypted source in the inbox store, whether it was pushed or caught up, so a restart loses none; the sequence id is saved in the same write as the messages it covers. Its state is `waitingForKey`, `waitingForUnlock`, `waitingForRetry` or `neverOpens`. The live watch opens it at once when its key is held (`open_xchat_held`, no request to X), and asks X at most 5 times over about 40 minutes. After that each sync tries it once a day, 3 chats at a time, and `tried` ends it at 7 tries as `neverOpens` with why: `keyNeverShared`, `damaged`, `signatureRefused`, `unreadable` or `sourceGone`. A `neverOpens` message still opens if its key is ever held. A 429 stops every retry. A failed unlock is tried again only when the network failed, 3 times (1, 10 and 60 minutes later); messages pushed meanwhile wait as `waitingForUnlock` and are never delivered as "(could not open …)". Any other refusal, a wrong PIN included, is never repeated and says what the owner does. The inbox read and the catch-up both report each state in words (`unopenedLine`).

Checked by: code and SubQ

### REQ-XCHAT-18: A message opened late still reaches the inbox

A catch-up appends what is newer than its gap. A message that arrived before the gap and opened during it is older, so `surfaceStored` in `src/twitter/dm/stored/client.ts` runs after every catch-up and inbox read: from log's own store, with no request to X, it adds each readable message of the last 30 days that the inbox doesn't have, and corrects a row still showing "(could not open …)" through a `messageEdited` event. Each message is kept once by its event id, and an own message already stored under another id (same chat and text within 2 minutes) is skipped. Only a message from the last 24 hours can wake the agent; older ones are added quietly as `backfill`. A saved line that only says `(a card)` is corrected the same way once a later read brings the card's link.

Checked by: code and SubQ
