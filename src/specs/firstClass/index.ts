import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const CLIENT = 'src/platformKit/firstClass/client.ts'
const TYPES = 'src/platformKit/firstClass/types.ts'
const GAPS = 'src/platformKit/firstClass/helpers/gaps.ts'
const CHECK = 'scripts/checks/checkFirstClass.ts'
const WATCH = 'src/inbox/watch/client.ts'
const FEED = 'src/platformKit/inboxFeed/client.ts'
const COMMAND = 'src/cli/platformWatch/index.ts'
const HOOK = 'src/agentHooks/answers/client.ts'

export const firstClass = {
  description: 'First-class platforms: every platform measured against X, each gap listed with what it causes, and the shared parts that close one',
  specPath: 'docs/specs/firstClass.md',
  codePaths: [CLIENT, TYPES, GAPS, CHECK, WATCH, FEED, COMMAND],
  anchors: {
    'REQ-FIRSTCLASS-01': [
      { kind: 'symbol', file: CLIENT, name: 'piecesOf' },
      { kind: 'symbol', file: TYPES, name: 'PIECE_IDS' },
      { kind: 'uses', file: CLIENT, name: 'CAPABILITIES' },
      { kind: 'uses', file: CLIENT, name: 'WATCHER_PLATFORMS' },
      { kind: 'uses', file: CLIENT, name: 'KNOWN_TYPES' },
    ],
    'REQ-FIRSTCLASS-02': [
      { kind: 'symbol', file: CLIENT, name: 'gapProblems' },
      { kind: 'symbol', file: CLIENT, name: 'firstClassProblems' },
      { kind: 'symbol', file: GAPS, name: 'FIRST_CLASS_GAPS' },
      { kind: 'uses', file: CHECK, name: 'firstClassProblems' },
    ],
    'REQ-FIRSTCLASS-03': [
      { kind: 'symbol', file: CLIENT, name: 'firstClassMarkdown' },
      { kind: 'symbol', file: TYPES, name: 'PIECES' },
    ],
    'REQ-FIRSTCLASS-04': [
      { kind: 'symbol', file: CLIENT, name: 'firstClassLine' },
      { kind: 'uses', file: HOOK, name: 'firstClassLine' },
    ],
    'REQ-FIRSTCLASS-05': [
      { kind: 'symbol', file: WATCH, name: 'REPLY_STEPS' },
      { kind: 'symbol', file: WATCH, name: 'CONTEXTS' },
      { kind: 'symbol', file: WATCH, name: 'WATCHER_CODE' },
      { kind: 'symbol', file: WATCH, name: 'replySteps' },
    ],
    'REQ-FIRSTCLASS-06': [
      { kind: 'symbol', file: COMMAND, name: 'platformWatchCommand' },
      { kind: 'uses', file: COMMAND, name: 'ownOrAttach' },
      { kind: 'symbol', file: FEED, name: 'storeFeedEvent' },
      { kind: 'symbol', file: FEED, name: 'recordFeedPosition' },
      { kind: 'symbol', file: FEED, name: 'feedCatchUp' },
    ],
  },
  rubrics: {
    'REQ-FIRSTCLASS-01': noul('Does piecesOf decide every piece in PIECE_IDS from the command index, WATCHER_PLATFORMS, KNOWN_TYPES, CAPABILITIES, the use case folder or the platform commands source, and never from FIRST_CLASS_GAPS?'),
    'REQ-FIRSTCLASS-02': noul('Does gapProblems report an absent piece that is not declared, a declared gap whose piece is present and a gap with no reason, does firstClassProblems also report a piece the reference platform lost, and does the check exit 1 on any problem?'),
    'REQ-FIRSTCLASS-03': noul('Does firstClassMarkdown list every platform and piece, the symptom and reason of each gap, and the build step of each piece?'),
    'REQ-FIRSTCLASS-04': noul('Does enginesAnswer add firstClassLine on SessionStart, naming the platforms with no live watch and the live ones with missing pieces?'),
    'REQ-FIRSTCLASS-05': noul('Are REPLY_STEPS, CONTEXTS and WATCHER_CODE typed as records keyed by WatcherPlatform, and does replySteps give a platform outside WATCHER_PLATFORMS the shared messagesRead and messagesSendLive steps?'),
    'REQ-FIRSTCLASS-06': noul('Does platformWatchCommand own the account through ownOrAttach, start from feedPosition, store each event with storeFeedEvent before recordFeedPosition moves the position, and catch up with feedCatchUp?'),
    unspecifiedBehavior: noul('Does the code call a platform outside the account engine and its governor, or hide a missing piece, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-FIRSTCLASS-01': MET,
    'REQ-FIRSTCLASS-02': MET,
    'REQ-FIRSTCLASS-03': MET,
    'REQ-FIRSTCLASS-04': MET,
    'REQ-FIRSTCLASS-05': MET,
    'REQ-FIRSTCLASS-06': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
