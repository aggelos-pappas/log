import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const TYPES = 'src/media/content/types.ts'
const READ = 'src/media/content/read.ts'
const CLIENT = 'src/media/content/client.ts'
const WORDS = 'src/media/content/words.ts'
const MAPPERS = 'python/platformKit/content/parts.py'
const CALLS = 'python/platformKit/content/calls.py'
const LIVE = 'src/media/livePicture/client.ts'
const SERVER = 'src/memory/map/app/apiServer.ts'
const SENT = 'src/memory/map/app/elements/index.ts'
const LINKS = 'src/memory/map/app/elements/plan.ts'
const CALL = 'src/memory/map/app/elements/call/index.ts'
const SMALL = 'src/mcp/apps/mapCards/widget/preview.ts'
const ROOM = 'src/memory/map/app/cards/roomServer.ts'
const FACE = 'src/memory/map/app/cards/groupFace.ts'
const TYPE_LISTS = 'src/platformKit/messages/client.ts'
const TYPE_CHECK = 'scripts/checks/checkMessageTypes.ts'
const READERS = 'python/platformKit/content/readers.py'
const SCAFFOLD = 'src/scaffold/platform/helpers/templates.ts'
const X_CHAT = 'vendor/twikit/twikit/xchat.py'
const X_PARTS = 'python/platformKit/content/xParts.py'
const X_INBOX = 'python/twitterApi/inboxSync.py'
const DESKTOP_LOOK = 'src/desktop/cards/page/style.ts'

export const messageContent = {
  description: 'What a message can hold on every platform, read into one schema and drawn the same way on every card',
  specPath: 'docs/specs/messageContent.md',
  codePaths: [TYPES, READ, CLIENT, WORDS, MAPPERS, CALLS, LIVE, SERVER, SENT, LINKS, CALL, SMALL, ROOM, FACE, DESKTOP_LOOK, TYPE_LISTS, TYPE_CHECK, READERS, SCAFFOLD, X_CHAT, X_PARTS, X_INBOX],
  anchors: {
    'REQ-MEDIA-CONTENT-01': [
      { kind: 'symbol', file: TYPES, name: 'CONTENT_SCHEMA' },
      { kind: 'symbol', file: READ, name: 'readPart' },
    ],
    'REQ-MEDIA-CONTENT-02': [
      { kind: 'symbol', file: MAPPERS, name: 'told' },
      { kind: 'symbol', file: READ, name: 'carried' },
    ],
    'REQ-MEDIA-CONTENT-03': [
      { kind: 'symbol', file: CLIENT, name: 'contentOf' },
      { kind: 'symbol', file: CLIENT, name: 'rememberContent' },
      { kind: 'symbol', file: LIVE, name: 'liveContent' },
      { kind: 'uses', file: SERVER, name: 'liveContent' },
    ],
    'REQ-MEDIA-CONTENT-04': [
      { kind: 'symbol', file: SENT, name: 'ELEMENTS' },
      { kind: 'symbol', file: SENT, name: 'drawSent' },
      { kind: 'symbol', file: LINKS, name: 'planOf' },
      { kind: 'symbol', file: WORDS, name: 'contentWords' },
    ],
    'REQ-MEDIA-CONTENT-05': [
      { kind: 'symbol', file: ROOM, name: 'roomOf' },
      { kind: 'symbol', file: FACE, name: 'groupFaces' },
      { kind: 'uses', file: DESKTOP_LOOK, name: 'groupFaceCss' },
      { kind: 'uses', file: DESKTOP_LOOK, name: 'elementsCss' },
    ],
    'REQ-MEDIA-CONTENT-06': [
      { kind: 'symbol', file: CALLS, name: 'discord_call' },
      { kind: 'symbol', file: CALLS, name: 'telegram_call' },
      { kind: 'symbol', file: CALLS, name: 'instagram_call' },
      { kind: 'symbol', file: CALLS, name: 'slack_call' },
      { kind: 'symbol', file: CALLS, name: 'x_call' },
      { kind: 'symbol', file: CALL, name: 'callElement' },
      { kind: 'uses', file: SMALL, name: 'lineOf' },
    ],
    'REQ-MEDIA-CONTENT-07': [
      { kind: 'symbol', file: TYPE_LISTS, name: 'loadPlatformMessages' },
      { kind: 'symbol', file: TYPE_LISTS, name: 'missingTypes' },
      { kind: 'symbol', file: TYPE_LISTS, name: 'readerProblems' },
      { kind: 'symbol', file: TYPE_LISTS, name: 'messagesProblems' },
      { kind: 'uses', file: TYPE_CHECK, name: 'messagesProblems' },
      { kind: 'symbol', file: READERS, name: 'READERS' },
      { kind: 'symbol', file: SCAFFOLD, name: 'messagesYaml' },
    ],
    'REQ-MEDIA-CONTENT-08': [
      { kind: 'symbol', file: X_CHAT, name: 'changed_message' },
      { kind: 'symbol', file: X_CHAT, name: 'app_cards_in' },
      { kind: 'symbol', file: X_CHAT, name: 'told_apart' },
      { kind: 'symbol', file: X_INBOX, name: 'said_by_them' },
      { kind: 'symbol', file: X_PARTS, name: 'x_chat' },
    ],
    'REQ-MEDIA-CONTENT-09': [
      { kind: 'symbol', file: TYPE_LISTS, name: 'orderLines' },
      { kind: 'symbol', file: TYPE_LISTS, name: 'shapeProblems' },
      { kind: 'symbol', file: 'python/platformKit/content/fiverrParts.py', name: 'fiverr' },
      { kind: 'symbol', file: 'python/platformKit/content/tiktokParts.py', name: 'tiktok' },
      { kind: 'symbol', file: 'python/platformKit/content/redditParts.py', name: 'reddit' },
      { kind: 'symbol', file: 'python/platformKit/content/facebookParts.py', name: 'facebook' },
    ],
  },
  rubrics: {
    'REQ-MEDIA-CONTENT-01': noul('Does one schema name every kind of content with the fields each may carry, and does readPart drop fields the kind does not list and turn an unnamed kind into unknown?'),
    'REQ-MEDIA-CONTENT-02': noul('Does each platform have one reader in python/platformKit/content, and is its answer saved with the message by the live watch, reads and catch-ups with no change to the tables of log.db?'),
    'REQ-MEDIA-CONTENT-03': noul('Is an older message read from its text and attachments, and one that only says something was sent completed through the account\'s own session and governor only when a card draws it, held in memory only, with nothing asked after a refusal?'),
    'REQ-MEDIA-CONTENT-04': noul('Does every kind in the schema have its own element under src/memory/map/app/elements, listed in ELEMENTS and drawn through drawSent on every card, with several pictures in one grid, each link drawn once, and contentWords saying the same in words where a card has one line?'),
    'REQ-MEDIA-CONTENT-05': noul('Is a chat with two or more other people, or one the platform calls a group with more than one other person, drawn with up to three faces, its name and a group line, and never a chat with one other person?'),
    'REQ-MEDIA-CONTENT-06': noul('Is a phone call on Discord, Telegram, Instagram, Slack and X read into the call kind by python/platformKit/content/calls.py and drawn as an inline call element with its kind, how it went and its length, and as an icon with words where a card has one line?'),
    'REQ-MEDIA-CONTENT-07': noul('Does every platform have a messages.yaml that lists each of its message types with an example and the parts it is read as, and does check:messageTypes fail for a platform without one, a type missing from a list the repo holds, a reader whose answer differs, or a kind or field the schema lacks?'),
    'REQ-MEDIA-CONTENT-08': noul('Is a group or settings change on X read into an event with the people named, saved without an alert and never as the last word or unread, and does a card that opens inside X carry the link X sent, with nothing opened by log?'),
    'REQ-MEDIA-CONTENT-09': noul('Does a platform whose types are listed before log reads its messages need an order of calls with one connect step and no live step before it, naming where the order was read, and do Fiverr, TikTok, Reddit and Facebook each have one and a reader?'),
    unspecifiedBehavior: noul('Does reading or drawing what a message holds send anything to a platform, or save a picture or a sound, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-MEDIA-CONTENT-01': MET,
    'REQ-MEDIA-CONTENT-02': MET,
    'REQ-MEDIA-CONTENT-03': MET,
    'REQ-MEDIA-CONTENT-04': MET,
    'REQ-MEDIA-CONTENT-05': MET,
    'REQ-MEDIA-CONTENT-06': MET,
    'REQ-MEDIA-CONTENT-07': MET,
    'REQ-MEDIA-CONTENT-08': MET,
    'REQ-MEDIA-CONTENT-09': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
