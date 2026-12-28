import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const CLIENT = 'src/desktop/cards/client.ts'
const SERVER = 'src/desktop/cards/server.ts'
const FEED = 'src/desktop/cards/feed.ts'
const SETTINGS = 'src/desktop/cards/settings.ts'
const TYPES = 'src/desktop/cards/types.ts'
const STACK = 'src/desktop/cards/page/stack.ts'
const LIGHT = 'src/desktop/cards/page/heldLight.ts'
const HOST = 'src/desktop/cards/page/host.ts'
const INITIALS = 'src/memory/map/app/words/initials.ts'
const FACE = 'src/memory/map/app/cards/wearFace.ts'
const PERSON = 'src/memory/map/app/cards/personServer.ts'
const COMMAND = 'src/cli/desktop/index.ts'
const KEPT = 'src/media/livePicture/kept.ts'
const LIVE = 'src/media/livePicture/client.ts'
const X_PICTURES = 'src/media/livePicture/twitter.ts'
const SCREENS = 'src/memory/map/app/screens/screensServer.ts'
const OPENS = 'src/memory/map/app/screens/opensServer.ts'
const APP_LINKS = 'src/desktop/cards/appLinks.ts'
const FACES = 'src/media/livePicture/faces.ts'
const SHARPER = 'src/media/livePicture/sharper.ts'
const SLOT = 'src/memory/map/app/cards/pictureSlot.ts'
const WAIT = 'src/memory/map/app/elements/wait.ts'

export const desktop = {
  description: 'The installed desktop app for Windows and macOS: log\'s notification cards stacked in a corner of the screen, with a sound, a settings pill and the map\'s own cards',
  specPath: 'docs/specs/desktop.md',
  codePaths: [CLIENT, SERVER, FEED, SETTINGS, TYPES, STACK, LIGHT, HOST, INITIALS, FACE, PERSON, COMMAND, KEPT, LIVE, X_PICTURES, SCREENS, OPENS, APP_LINKS, FACES, SHARPER, SLOT, WAIT],
  anchors: {
    'REQ-DESKTOP-01': [
      { kind: 'symbol', file: CLIENT, name: 'tellApp' },
      { kind: 'symbol', file: TYPES, name: 'DesktopSaid' },
    ],
    'REQ-DESKTOP-02': [{ kind: 'symbol', file: SERVER, name: 'serveCards' }],
    'REQ-DESKTOP-03': [{ kind: 'symbol', file: HOST, name: 'reportSolid' }],
    'REQ-DESKTOP-04': [
      { kind: 'symbol', file: FEED, name: 'newCards' },
      { kind: 'symbol', file: FEED, name: 'followCards' },
      { kind: 'uses', file: FEED, name: 'withoutIgnored' },
      { kind: 'uses', file: FEED, name: 'quietUntil' },
    ],
    'REQ-DESKTOP-05': [
      { kind: 'symbol', file: STACK, name: 'CardStack' },
      { kind: 'symbol', file: LIGHT, name: 'holdLight' },
      { kind: 'uses', file: STACK, name: 'makeDraggable' },
      { kind: 'uses', file: STACK, name: 'deckPlace' },
    ],
    'REQ-DESKTOP-06': [
      { kind: 'symbol', file: INITIALS, name: 'initialsOf' },
      { kind: 'symbol', file: INITIALS, name: 'tintOf' },
      { kind: 'symbol', file: FACE, name: 'wearFace' },
      { kind: 'symbol', file: PERSON, name: 'ownerPicture' },
      { kind: 'symbol', file: FACES, name: 'liveFace' },
      { kind: 'symbol', file: SHARPER, name: 'faceBytes' },
      { kind: 'uses', file: PERSON, name: 'livePathOfFace' },
      { kind: 'symbol', file: 'python/telegramApi/chats.py', name: 'faces' },
      { kind: 'symbol', file: 'python/discordApi/engine.py', name: 'faces_of_people' },
      { kind: 'symbol', file: 'python/instagramApi/engine.py', name: 'faces_sync' },
      { kind: 'symbol', file: 'python/twitterApi/engine.py', name: 'faces' },
    ],
    'REQ-DESKTOP-10': [
      { kind: 'symbol', file: OPENS, name: 'opensOf' },
      { kind: 'uses', file: SCREENS, name: 'opensOf' },
      { kind: 'symbol', file: APP_LINKS, name: 'addressesOf' },
      { kind: 'uses', file: SERVER, name: 'addressesOf' },
    ],
    'REQ-DESKTOP-11': [
      { kind: 'symbol', file: SLOT, name: 'pictureInto' },
      { kind: 'uses', file: FACE, name: 'pictureInto' },
      { kind: 'symbol', file: WAIT, name: 'waitFor' },
      { kind: 'uses', file: STACK, name: 'CARD_GREW' },
    ],
    'REQ-DESKTOP-09': [
      { kind: 'symbol', file: KEPT, name: 'keptPicture' },
      { kind: 'symbol', file: LIVE, name: 'livePicture' },
      { kind: 'uses', file: LIVE, name: 'keptPicture' },
      { kind: 'symbol', file: X_PICTURES, name: 'twitterPictures' },
      { kind: 'uses', file: SCREENS, name: 'sentOf' },
      { kind: 'symbol', file: 'python/instagramApi/engine.py', name: 'pictures_sync' },
      { kind: 'symbol', file: 'python/discordApi/engine.py', name: 'pictures_of_messages' },
      { kind: 'symbol', file: 'python/twitterApi/engine.py', name: 'pictured_attachment' },
    ],
    'REQ-DESKTOP-07': [
      { kind: 'symbol', file: SETTINGS, name: 'saveSettings' },
      { kind: 'value', file: TYPES, name: 'DESKTOP_SCOPE', equals: 'desktopCards' },
    ],
    'REQ-DESKTOP-08': [
      { kind: 'symbol', file: COMMAND, name: 'desktopCommand' },
      { kind: 'symbol', file: CLIENT, name: 'buildApp' },
      { kind: 'symbol', file: CLIENT, name: 'installedApp' },
    ],
  },
  rubrics: {
    'REQ-DESKTOP-01': noul('Does the host write host.json with its Bun and its own path, say ready with the page address on standard output, and end when its standard input closes?'),
    'REQ-DESKTOP-02': noul('Does serveCards listen on 127.0.0.1 only, refuse a request without its key or from another host or origin, and open only https links and links to the Discord and Telegram apps?'),
    'REQ-DESKTOP-03': noul('Does the page report the boxes of its cards and pill, and whether a card is held, so the window can let every other press through?'),
    'REQ-DESKTOP-04': noul('Do new cards come from the event record after the last one read, leaving out ignored, muted, hated and quiet chats and a chat the owner wrote in within three minutes, with group talk held to one card in five minutes?'),
    'REQ-DESKTOP-05': noul('Does CardStack show the newest card in front with at most two behind, make each leave after nine seconds unless the pointer is on the stack, bring the card under the pointer to the front with the others behind it, spring back a short drag and remove a card thrown further?'),
    'REQ-DESKTOP-06': noul('Does wearFace show the picture when there is one and otherwise the initials on a colour that depends on the name alone, and does the owner get a picture from another of their accounts when a platform has none, and is a missing picture asked of the platform through the account\'s own engine and then kept?'),
    'REQ-DESKTOP-10': noul('Does a press on a card open its chat in the Discord or Telegram app when that app is on the computer and in the browser otherwise, with every other kind of address refused?'),
    'REQ-DESKTOP-11': noul('Does a picture or link preview that is still loading show a shimmer in its place, replaced by the picture, or by initials or plain words when none comes?'),
    'REQ-DESKTOP-09': noul('Is a sent picture taken from the copy log keeps first, and otherwise read only when a card draws it through the account\'s own engine and governor, held in memory only, with a refusal stopping picture reads for that account, Instagram view-once photos skipped, and plain words shown when no picture comes?'),
    'REQ-DESKTOP-07': noul('Are place, look, sound, volume, opening at sign-in and muted chats read from and saved to the desktopCards state, with opening at sign-in off by default?'),
    'REQ-DESKTOP-08': noul('Does log desktop take start, stop, status, mute, install and build, each answering in plain words and in JSON?'),
    unspecifiedBehavior: noul('Does the desktop code send anything to a platform, or serve the cards to another computer, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-DESKTOP-01': MET,
    'REQ-DESKTOP-02': MET,
    'REQ-DESKTOP-03': MET,
    'REQ-DESKTOP-04': MET,
    'REQ-DESKTOP-05': MET,
    'REQ-DESKTOP-06': MET,
    'REQ-DESKTOP-10': MET,
    'REQ-DESKTOP-11': MET,
    'REQ-DESKTOP-09': MET,
    'REQ-DESKTOP-07': MET,
    'REQ-DESKTOP-08': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
