import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const QUEUE = 'src/cli/twitter/helpers/queue.ts'
const DMS = 'src/cli/twitter/helpers/dms.ts'
const CHAT = 'src/cli/twitter/helpers/chat.ts'
const PERSON = 'src/twitter/dm/person/client.ts'
const SESSION = 'src/twitter/account/session/client.ts'
const ENGINE = 'python/twitterApi/engine.py'
const SYNC = 'python/twitterApi/inboxSync.py'
const TWIKIT = 'vendor/twikit/twikit/client/client.py'

export const xChat = {
  description: 'X Chat: the prior-conversation drop, reading it with the saved PIN, and reactions and read receipts as follow-ups',
  specPath: 'docs/specs/xChat.md',
  codePaths: [QUEUE, DMS, CHAT, PERSON, SESSION, ENGINE, SYNC, TWIKIT, 'vendor/twikit/twikit/client/gql.py', 'src/twitter/post/send/client.ts', 'src/cli/twitter/helpers/send.ts', 'vendor/twikit/twikit/user.py'],
  anchors: {
    'REQ-XCHAT-15': [
      { kind: 'symbol', file: TWIKIT, name: 'send_xchat_media' },
      { kind: 'symbol', file: ENGINE, name: 'xchat_media_shape' },
      { kind: 'symbol', file: 'python/platformKit/media.py', name: 'media_size' },
    ],
    'REQ-XCHAT-14': [
      { kind: 'symbol', file: ENGINE, name: 'xchat_direct_text' },
      { kind: 'symbol', file: TWIKIT, name: 'start_xchat_conversation' },
      { kind: 'symbol', file: 'vendor/twikit/twikit/client/gql.py', name: 'add_xchat_conversation_keys' },
    ],
    'REQ-XCHAT-13': [
      { kind: 'symbol', file: ENGINE, name: 'name_people' },
    ],
    'REQ-XCHAT-12': [
      { kind: 'symbol', file: ENGINE, name: 'xchat_group_text' },
      { kind: 'symbol', file: 'src/twitter/dm/person/client.ts', name: 'xChatWho' },
      { kind: 'uses', file: 'src/cli/twitter/helpers/send.ts', name: 'xChatWho' },
      { kind: 'uses', file: 'src/cli/twitter/helpers/queue.ts', name: 'xChatWho' },
    ],
    'REQ-XCHAT-11': [
      { kind: 'symbol', file: TWIKIT, name: 'send_xchat_voice' },
      { kind: 'symbol', file: TWIKIT, name: 'upload_xchat_media' },
      { kind: 'symbol', file: TWIKIT, name: 'send_xchat_message' },
      { kind: 'symbol', file: TWIKIT, name: 'xchat_latest_key' },
    ],
    'REQ-XCHAT-01': [
      { kind: 'string', file: QUEUE, includes: 'xchatContacts' },
      { kind: 'symbol', file: ENGINE, name: 'xchat_contacts' },
      { kind: 'symbol', file: TWIKIT, name: 'get_xchat_conversations' },
    ],
    'REQ-XCHAT-02': [{ kind: 'string', file: QUEUE, includes: 'priorConversation' }],
    'REQ-XCHAT-03': [{ kind: 'string', file: QUEUE, includes: 'xChatCheckFailed' }],
    'REQ-XCHAT-04': [{ kind: 'string', file: QUEUE, includes: 'skipXChatCheck' }],
    'REQ-XCHAT-05': [
      { kind: 'string', file: SESSION, includes: 'chatPin.txt' },
      { kind: 'string', file: ENGINE, includes: 'pinPath' },
      { kind: 'symbol', file: TWIKIT, name: 'unlock_xchat' },
      { kind: 'symbol', file: TWIKIT, name: 'get_xchat_messages' },
    ],
    'REQ-XCHAT-06': [
      { kind: 'string', file: CHAT, includes: 'xchatUnlock' },
      { kind: 'symbol', file: CHAT, name: 'isChatPin' },
    ],
    'REQ-XCHAT-07': [
      { kind: 'symbol', file: PERSON, name: 'mergeThreads' },
      { kind: 'symbol', file: PERSON, name: 'personKeyOf' },
    ],
    'REQ-XCHAT-08': [
      { kind: 'symbol', file: PERSON, name: 'reactedOnly' },
      { kind: 'symbol', file: PERSON, name: 'waitingOnYou' },
    ],
    'REQ-XCHAT-09': [
      { kind: 'symbol', file: PERSON, name: 'openedNoReply' },
      { kind: 'symbol', file: PERSON, name: 'followUpDue' },
      { kind: 'string', file: ENGINE, includes: 'last_read_event_id' },
      { kind: 'string', file: ENGINE, includes: 'openedByThem' },
      { kind: 'string', file: SYNC, includes: 'openedByThem' },
    ],
    'REQ-XCHAT-10': [{ kind: 'string', file: DMS, includes: '[--waiting]' }],
    'REQ-XCHAT-16': [
      { kind: 'symbol', file: TWIKIT, name: 'unlock_xchat' },
      { kind: 'symbol', file: TWIKIT, name: '_xchat_keep_signers' },
      { kind: 'symbol', file: TWIKIT, name: '_xchat_with_held_key' },
      { kind: 'symbol', file: TWIKIT, name: '_xchat_refresh_keys' },
    ],
    'REQ-XCHAT-17': [
      { kind: 'symbol', file: TWIKIT, name: 'open_xchat_held' },
      { kind: 'symbol', file: SYNC, name: 'tried' },
      { kind: 'symbol', file: ENGINE, name: 'reopen_held' },
      { kind: 'symbol', file: ENGINE, name: 'reopen_unopened' },
      { kind: 'symbol', file: ENGINE, name: 'xchat_stream' },
      { kind: 'symbol', file: DMS, name: 'unopenedLine' },
    ],
    'REQ-XCHAT-18': [
      { kind: 'symbol', file: 'src/twitter/dm/stored/client.ts', name: 'surfaceStored' },
      { kind: 'symbol', file: CHAT, name: 'twitterCatchUp' },
    ],
  },
  rubrics: {
    'REQ-XCHAT-01': noul('When a queue has a pending dm item, does queue check call the engine with action xchatContacts, and does xchat_contacts return every participant id of the account X Chat conversations other than the account own id?'),
    'REQ-XCHAT-02': noul('Does queue check set status to skipped and a result starting with priorConversation on every pending dm item whose userId is in the contacts, and save the queue when any was dropped?'),
    'REQ-XCHAT-03': noul('When the xchatContacts answer is not ok, does queue check refuse and return at once instead of going on with the dms unchecked?'),
    'REQ-XCHAT-04': noul('Is the xchatContacts read in queue check skipped only when the skipXChatCheck flag is true, and never for any other flag or by default?'),
    'REQ-XCHAT-05': noul('In the dms command, is chatPin set only from secrets?.messengerPin, where secrets comes from context.accounts.loginSecrets, and never from a command flag or argument, does runTwitterEngine write it to a file in the run temporary folder and pass only its pinPath, and does the engine call client.unlock_xchat with that file text before reading X Chat messages?'),
    'REQ-XCHAT-06': noul('Does chat pin ask with a masked password prompt twice, run the engine with action xchatUnlock, and update messengerPin in the account store only after that answer is ok, never printing the PIN?'),
    'REQ-XCHAT-07': noul('Does mergeThreads put a person legacy thread (ids joined by a dash) and X Chat thread (ids joined by a colon) into one row through personKeyOf, and does the dms command read --with through the engine inbox action with withHandle?'),
    'REQ-XCHAT-08': noul('Does reactedOnly return true when the thread last message is not from the account and its lastText is a (reacted ...) marker, and does waitingOnYou return false for such a thread?'),
    'REQ-XCHAT-09': noul('Is openedByThem true only when the account sent last and the other person last_read_event_id in thread_of, or their read-marker event time in inboxSync, is at or past that last message, and does followUpDue return true for a thread where openedNoReply is true?'),
    'REQ-XCHAT-10': noul('With --waiting, does the dms command keep only the threads where waitingOnYou is true, list the followUpDue threads apart as follow-ups, and put them in followUps with --json?'),
    'REQ-XCHAT-15': noul('In python/twitterApi/engine.py, does a dm with a file go through X Chat when the recipient is in XCHAT_DIRECT or the old route answers 349 with a pinPath, where xchat_direct_text sends the first file with client.send_xchat_media, its media type from xchat_media_shape (1 image, 2 gif, 3 video, 4 audio, 5 any other file) with width and height from media_size and duration_millis from mp4_duration_ms for a video or audio; and in vendor/twikit/twikit/client/client.py does send_xchat_media use one message id for upload_xchat_media and send_xchat_message and send the file as the message one media attachment with the text alongside?'),
    'REQ-XCHAT-14': noul('In python/twitterApi/engine.py, when send_dm is refused with code 349 with a pinPath, or the recipient is already in XCHAT_DIRECT, does the dm go to xchat_direct_text, which unlocks with xchat_read_keys when client._xchat is None, derives the conversation id as the two user ids sorted and joined by a colon, takes the key from xchat_latest_key or else from start_xchat_conversation, and sends with send_xchat_message; does any other refusal still raise; in vendor/twikit/twikit/client/client.py does start_xchat_conversation refuse when either person has no registered X Chat public key, call prepare_conversation_key_change over both latest keys, post add_xchat_conversation_keys and raise without a conversation_key_change_sequence_id; and does the dm command in src/cli/twitter/helpers/send.ts pass chatPin for every dm when a PIN is saved, refusing xchatPinMissing only for a group, and does the queue run in src/cli/twitter/helpers/queue.ts pass the saved messengerPin as chatPin with every dm item it sends?'),
    'REQ-XCHAT-13': noul('In python/twitterApi/engine.py, do synced_inbox and inbox both call name_people on the threads they return, does name_people give every person with a numeric id and no handle a handle from stored conversation handles, the legacy users or handle_of, and keep what it finds with remember_handles, and does handle_of leave a failed lookup uncached; and in vendor/twikit/twikit/user.py does User fall back to core.name and core.screen_name when legacy has none?'),
    'REQ-XCHAT-12': noul('Do the dm command and the queue run pass a group id to the voice check as conversationId with a null userId, through xChatWho; does planSend in src/twitter/post/send/client.ts accept a g-and-digits target only for the dm action and refuse other non-digit targets with userIdInvalid; does the dm command in src/cli/twitter/helpers/send.ts read messengerPin for a group target, refuse xchatPinMissing without it and pass chatPin; in python/twitterApi/engine.py does a dm with a group userId go to xchat_group_text, which unlocks with xchat_read_keys when client._xchat is None and calls client.send_xchat_message; and in vendor/twikit/twikit/client/client.py does send_xchat_voice use one message id for upload_xchat_media and send_xchat_message (which passes it to encrypt_message and refuses a payload under another id), and does upload_xchat_media post each part as application/octet-stream to the resume_upload_url Initialize answered when it is on ton.x.com, with the bearer, an auth_token and ct0 Cookie and the CSRF token, while initialize_xchat_media_upload in gql.py sends no content_type?'),
    'REQ-XCHAT-11': noul('In vendor/twikit/twikit/client/client.py, does xchat_latest_key open the newest key from extract_conversation_keys over the conversation key change events of get_xchat_conversation_data; does upload_xchat_media encrypt with encrypt_stream, call initialize_xchat_media_upload, POST each part to XCHAT_MEDIA_URL with concurrent=true, resumeId and partNumber counting from 0 and Content-Type application/octet-stream, raise when a part answers 400 or more, and call finalize_xchat_media_upload with the number of parts; does send_xchat_message call encrypt_message with the conversation key and version and send_xchat_message_create with payload.message_id, payload.encrypted_content and payload.encoded_event_signature, raising without an encoded_message_event; and does send_xchat_voice send one attachment with media_type XCHAT_MEDIA_AUDIO and duration_millis?'),
    'REQ-XCHAT-16': noul('In vendor/twikit/twikit/client/client.py, does unlock_xchat return without replacing _xchat when the same PIN already opened it and fresh is false; does a new Chat get every signing key in _xchat_signing before it replaces the old one; does _xchat_keep_signers merge into _xchat_signing and set all of them; do _xchat_open and _xchat_decrypt_batch open a message with a kept conversation key when chat-xdk has none; and does a pushed conversationKeyChange have its keys kept?'),
    'REQ-XCHAT-17': noul('In python/twitterApi, is a message that does not open saved with original_b64 by both the live watch and the sync; does tried count one try a day, end at OPEN_TRIES as neverOpens with why, and never end a waitingForUnlock message; does reopen_held ask X for nothing; does the live watch ask X at most len(XCHAT_REOPEN_AFTER) times per message, stop every retry on a 429, retry an unlock only when network_only is true and at most len(XCHAT_UNLOCK_AFTER) times, and never deliver a held message as could not open?'),
    'REQ-XCHAT-18': noul('Does surfaceStored in src/twitter/dm/stored/client.ts add only readable messages from the last SURFACE_DAYS that messages does not hold, correct only rows whose text matches PLACEHOLDER through messageEditedEvent, skip an own message with a twin within TWIN_MS, and use source catchUp only within WAKES_AGENT_MS and backfill otherwise; and do twitterCatchUp and the dms inbox read both call it?'),
    unspecifiedBehavior: noul('Is there a path where X Chat is read through a browser, the PIN is printed or passed as a flag, or a pending dm skips the prior-conversation check without --skipXChatCheck, that the specification does not describe?'),
  },
  assertions: {
    'REQ-XCHAT-01': MET,
    'REQ-XCHAT-02': MET,
    'REQ-XCHAT-03': MET,
    'REQ-XCHAT-04': MET,
    'REQ-XCHAT-05': MET,
    'REQ-XCHAT-06': MET,
    'REQ-XCHAT-07': MET,
    'REQ-XCHAT-08': MET,
    'REQ-XCHAT-09': MET,
    'REQ-XCHAT-10': MET,
    'REQ-XCHAT-11': MET,
    'REQ-XCHAT-12': MET,
    'REQ-XCHAT-13': MET,
    'REQ-XCHAT-14': MET,
    'REQ-XCHAT-15': MET,
    'REQ-XCHAT-16': MET,
    'REQ-XCHAT-17': MET,
    'REQ-XCHAT-18': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
