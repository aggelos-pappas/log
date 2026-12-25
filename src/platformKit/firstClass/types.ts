export const PIECE_IDS = ['session', 'liveWatch', 'eventTypes', 'catchUp', 'activity', 'chatsList', 'messagesRead', 'messagesWatch', 'messagesSend', 'messagesReact', 'voiceNotesSend', 'readFromDb', 'claimOnSend', 'catchUpBeforeSend', 'plays'] as const
export type PieceId = (typeof PIECE_IDS)[number]

export interface Piece {
  title: string
  symptom: string
  build: string
}

export const GAP_STATUSES = ['missing', 'notOffered'] as const
export type GapStatus = (typeof GAP_STATUSES)[number]

export interface Gap {
  status: GapStatus
  why: string
}

export type PlatformGaps = Readonly<Partial<Record<PieceId, Gap>>>

export const REFERENCE_PLATFORM = 'twitter'

export const PIECES: Readonly<Record<PieceId, Piece>> = {
  session: { title: 'Session check', symptom: 'nobody knows the account was signed out until something fails', build: 'Fill in `ping` in the engine so it answers `loginState` from the platform itself.' },
  liveWatch: { title: 'Live alerts', symptom: 'new messages are never told to you; you only find them by asking', build: 'Add the engine\'s `watch` action. With a push connection, stream it. Without one, use `python/platformKit/pollWatch.py`, which counts each request in the governor. Make the command with `platformWatchCommand` (`src/cli/platformWatch`), then add the platform to `WATCHER_PLATFORMS`, `WATCH_COMMANDS`, `WATCHER_CODE`, `REPLY_STEPS` and `CONTEXTS`; the compiler names each table still without it.' },
  eventTypes: { title: 'Known events', symptom: 'what arrives shows as "Not recognised yet"', build: 'List what the watch emits in `KNOWN_TYPES` (`src/inbox/store/types.ts`), and give each new name words in `EVENT_TYPES`.' },
  catchUp: { title: 'Catch-up after a gap', symptom: 'messages sent while log was off are lost', build: 'Save a position with each message, and add the engine\'s `catchUp` action that reads from it. `platformWatchCommand` calls it after every gap.' },
  activity: { title: 'Likes, comments, reactions and follows', symptom: 'likes, comments, reactions and follows are never told to you', build: 'Emit each one as a `notification` event from the watch.' },
  chatsList: { title: 'Listing chats', symptom: 'the shared chat list leaves this platform out', build: 'Add the list command and its row under chats list in `CAPABILITIES`.' },
  messagesRead: { title: 'Reading a chat', symptom: 'an agent can\'t read a conversation here', build: 'Add the read command and its row under messages read in `CAPABILITIES`, then list every type of message the platform has in `src/<platform>/messages.yaml` and read each one in `python/platformKit/content`; `check:messageTypes` fails until every type is there.' },
  messagesWatch: { title: 'The shared watch tool', symptom: 'an app connected to log can\'t listen here, even if log itself does', build: 'Add the watch command\'s row under messages watch in `CAPABILITIES`.' },
  messagesSend: { title: 'Sending a message', symptom: 'an agent can\'t answer anyone here', build: 'Add the send command, a dry run without `--live --approvedBy`, and its row under messages send in `CAPABILITIES`.' },
  messagesReact: { title: 'Reacting', symptom: 'an agent can\'t react to a message here', build: 'Add the react command and its row under messages react in `CAPABILITIES`.' },
  voiceNotesSend: { title: 'Voice notes', symptom: 'your voice notes can\'t be sent here', build: 'Add the voice command and its row under voice notes send in `CAPABILITIES`.' },
  readFromDb: { title: 'Reading from log\'s own store', symptom: 'every read asks the platform again, which is slower and uses up the daily limit', build: 'Ask `readSourceFor` before the platform, and call `markBackfilled` after a full read.' },
  claimOnSend: { title: 'One session per chat', symptom: 'two sessions can answer the same person twice', build: 'Take the chat with `guardSend` before the send, and check it before each part.' },
  catchUpBeforeSend: { title: 'Up to date before sending', symptom: 'an answer can go out before their newest message is read', build: 'Call `waitCaughtUp` first in the send\'s gate.' },
  plays: { title: 'A use case', symptom: 'an agent has no steps to follow for this platform', build: 'Write the first workflow in `docs/useCases/<platform>/`.' },
}
