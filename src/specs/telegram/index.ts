import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const SESSION = 'src/telegram/account/session/client.ts'
const COMMAND = 'src/cli/telegram/index.ts'
const PLATFORMS = 'src/cli/runner/helpers/platforms.ts'
const ROUTES = 'src/directApi/engine/client.ts'
const ENGINE = 'python/telegramApi/engine.py'
const SCHEMA = 'python/telegramApi/schema.py'
const CHATS = 'src/cli/telegram/chats/index.ts'
const GROUP = 'src/cli/telegram/group/index.ts'
const API = 'src/cli/telegram/api/index.ts'
const METHODS = 'src/telegram/api/methods/client.ts'
const WATCH = 'src/cli/telegram/index.ts'
const LIVE = 'src/telegram/inbox/live/client.ts'
const SEND = 'src/cli/telegram/send/index.ts'
const WATCHERS = 'src/platformKit/watcher/types.ts'
const TYPES = 'src/inbox/store/types.ts'
const EXTENDERS = 'src/storage/platform/helpers/extenders.ts'

export const telegram = {
  description: 'Telegram: the account session, its engine, its own answer recorded, and its wiring',
  specPath: 'docs/specs/telegram.md',
  codePaths: [SESSION, COMMAND, PLATFORMS, ROUTES, ENGINE, SCHEMA, CHATS, GROUP, API, METHODS, WATCH, SEND, LIVE, WATCHERS, TYPES, EXTENDERS],
  anchors: {
    'REQ-TELEGRAM-01': [
      { kind: 'symbol', file: SESSION, name: 'TELEGRAM_PLATFORM' },
      { kind: 'symbol', file: SESSION, name: 'findTelegramAccount' },
      { kind: 'symbol', file: SESSION, name: 'telegramGate' },
      { kind: 'string', file: SESSION, includes: 'TELEGRAM' },
    ],
    'REQ-TELEGRAM-02': [
      { kind: 'symbol', file: SESSION, name: 'runTelegramEngine' },
      { kind: 'string', file: SESSION, includes: 'telegramApi' },
    ],
    'REQ-TELEGRAM-03': [
      { kind: 'symbol', file: SESSION, name: 'recordTelegramSession' },
      { kind: 'symbol', file: COMMAND, name: 'telegramSessionCommand' },
    ],
    'REQ-TELEGRAM-04': [
      { kind: 'string', file: PLATFORMS, includes: 'telegram' },
      { kind: 'string', file: ROUTES, includes: 'telegram' },
    ],
    'REQ-TELEGRAM-05': [
      { kind: 'string', file: COMMAND, includes: 'signIn' },
      { kind: 'string', file: COMMAND, includes: 'approvedBy' },
    ],
    'REQ-TELEGRAM-07': [
      { kind: 'string', file: SCHEMA, includes: 'api.tl' },
      { kind: 'string', file: ENGINE, includes: 'apiWrite' },
    ],
    'REQ-TELEGRAM-08': [
      { kind: 'symbol', file: CHATS, name: 'telegramChatsCommand' },
      { kind: 'symbol', file: CHATS, name: 'telegramReadCommand' },
      { kind: 'string', file: CHATS, includes: 'messages.getDialogs' },
    ],
    'REQ-TELEGRAM-09': [
      { kind: 'symbol', file: GROUP, name: 'telegramGroupCommand' },
      { kind: 'string', file: ENGINE, includes: 'channels.leaveChannel' },
      { kind: 'string', file: ENGINE, includes: 'messages.deleteChatUser' },
    ],
    'REQ-TELEGRAM-10': [
      { kind: 'symbol', file: METHODS, name: 'TELEGRAM_ACTIONS' },
      { kind: 'symbol', file: METHODS, name: 'WRITE_REFUSED' },
      { kind: 'symbol', file: API, name: 'telegramApiCommand' },
    ],
    'REQ-TELEGRAM-11': [
      { kind: 'symbol', file: WATCH, name: 'telegramWatchCommand' },
      { kind: 'symbol', file: LIVE, name: 'telegramCatchUp' },
      { kind: 'string', file: WATCHERS, includes: 'telegram' },
      { kind: 'string', file: ENGINE, includes: 'catchUp' },
    ],
    'REQ-TELEGRAM-12': [
      { kind: 'string', file: TYPES, includes: 'ownMessage' },
      { kind: 'symbol', file: EXTENDERS, name: 'telegramExtender' },
    ],
    'REQ-TELEGRAM-13': [
      { kind: 'symbol', file: 'src/telegram/inbox/live/client.ts', name: 'recordSizes' },
      { kind: 'symbol', file: 'src/telegram/inbox/live/client.ts', name: 'withSavedSize' },
      { kind: 'symbol', file: 'src/telegram/inbox/live/client.ts', name: 'sizesWanted' },
      { kind: 'symbol', file: LIVE, name: 'storeTelegramEvent' },
      { kind: 'symbol', file: LIVE, name: 'alwaysTaken' },
      { kind: 'symbol', file: LIVE, name: 'pushBoxOf' },
      { kind: 'symbol', file: LIVE, name: 'rememberOwner' },
      { kind: 'symbol', file: LIVE, name: 'ownerActiveIn' },
    ],
    'REQ-TELEGRAM-14': [
      { kind: 'symbol', file: SEND, name: 'telegramSendCommand' },
      { kind: 'string', file: SEND, includes: 'voiceGateFailed' },
      { kind: 'string', file: SEND, includes: 'followUp' },
      { kind: 'string', file: SEND, includes: 'overGate' },
      { kind: 'string', file: SEND, includes: 'chatClaimedElsewhere' },
    ],
    'REQ-TELEGRAM-15': [
      { kind: 'string', file: CHATS, includes: 'from the .db' },
    ],
    'REQ-TELEGRAM-16': [
      { kind: 'symbol', file: 'src/media/livePicture/client.ts', name: 'livePicture' },
      { kind: 'symbol', file: 'src/media/livePicture/helpers.ts', name: 'placeholderWords' },
      { kind: 'string', file: ENGINE, includes: 'upload.getFile' },
    ],
  },
  rubrics: {
    'REQ-TELEGRAM-01': noul('Does findTelegramAccount find the account through findPlatformAccount with TELEGRAM_PLATFORM, whose accountPlatform is TELEGRAM, and does telegramGate check it with platformGate before the engine runs?'),
    'REQ-TELEGRAM-02': noul('Does runTelegramEngine run the account through runPlatformEngine with TELEGRAM_PLATFORM, whose engine is python/telegramApi/engine.py?'),
    'REQ-TELEGRAM-03': noul('Does the telegram session check command send nothing to Telegram beyond the check, and record the answer Telegram gave through recordTelegramSession, which merges refreshed cookies for TELEGRAM_COOKIE_DOMAIN back into the row?'),
    'REQ-TELEGRAM-04': noul('Is telegram listed in PLATFORMS and PLATFORM_SITES, and does DIRECT_ROUTES have a telegramSession route for platform telegram?'),
    'REQ-TELEGRAM-05': noul('Does log telegram session signIn require --apply and --approvedBy before it sends anything to Telegram, and does it send only the step its flags name (--phone the code, --code the sign-in, --password 2FA) through the account engine?'),
    'REQ-TELEGRAM-07': noul('Does the engine build its schema from Telegram Web A api.tl with the client MTProto service types, at layer 234, and run every action through the shared platform kit and its governor?'),
    'REQ-TELEGRAM-08': noul('Do telegram chats and telegram read send nothing that acts, use messages.getDialogs and messages.getHistory, and refuse an ambiguous title with its candidates?'),
    'REQ-TELEGRAM-09': noul('Is telegram group leave a dry run without --live and --approvedBy, and does the live run send channels.leaveChannel or messages.deleteChatUser, read the chat back, report success only when Telegram lists the account as left, and keep its evidence in the private state folder?'),
    'REQ-TELEGRAM-10': noul('Does telegram api methods list every Web A function with what runs it, and does telegram api call run reads directly, need --live and --approvedBy for a method that acts, and refuse WRITE_REFUSED methods?'),
    'REQ-TELEGRAM-11': noul('Is telegram watch the account one owner through ownOrAttach, is telegram in WATCHER_PLATFORMS and WATCH_COMMANDS, and does telegramCatchUp ask for updates.getDifference from the saved pts and date and read channels past their saved message id?'),
    'REQ-TELEGRAM-12': noul('Are message, ownMessage, watching, open and closed in KNOWN_TYPES.telegram, and does the Telegram extender give chats their kind from the id prefix?'),
    'REQ-TELEGRAM-13': noul('Are the owner own messages stored live in every chat, and do a person DM and a mentioned group message always go to addPending, while in chats where ownerActiveIn finds an owner message in the last ACTIVE_DAYS bot DMs, messages naming the owner and messages in groups of at most SMALL_GROUP_MEMBERS (by the size Telegram gives, else the last size log saved) also go there and the rest is stored with source backfill, and does rememberOwner keep the username Telegram gives on open?'),
    'REQ-TELEGRAM-14': noul('Is telegram send a dry run without --live and --approvedBy, and does the live send wait for catch-up, pass the voice gate, claim the chat and send one message per line, with overGate skipping only the voice gate read?'),
    'REQ-TELEGRAM-15': noul('Does telegram read answer from log.db through readSourceFor when the watcher is live and the chat was backfilled, and mark the chat backfilled after a platform read?'),
    'REQ-TELEGRAM-16': noul('Is a picture sent on Telegram fetched only when a card asks for it, in one governed read for the pictures asked together, held in memory only and never written to disk or log.db, with a refusal stopping picture reads for that account and plain words shown when no picture comes back?'),
    unspecifiedBehavior: noul('Does the Telegram code call Telegram outside the engine and its governor, or record anything but the answer Telegram gave, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-TELEGRAM-01': MET,
    'REQ-TELEGRAM-02': MET,
    'REQ-TELEGRAM-03': MET,
    'REQ-TELEGRAM-04': MET,
    'REQ-TELEGRAM-05': MET,
    'REQ-TELEGRAM-07': MET,
    'REQ-TELEGRAM-08': MET,
    'REQ-TELEGRAM-09': MET,
    'REQ-TELEGRAM-10': MET,
    'REQ-TELEGRAM-11': MET,
    'REQ-TELEGRAM-12': MET,
    'REQ-TELEGRAM-13': MET,
    'REQ-TELEGRAM-14': MET,
    'REQ-TELEGRAM-15': MET,
    'REQ-TELEGRAM-16': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
