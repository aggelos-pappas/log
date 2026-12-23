import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const SESSION = 'src/gmail/account/session/client.ts'
const COMMAND = 'src/cli/gmail/index.ts'
const MAIL = 'src/cli/gmail/helpers/mail.ts'
const FEED = 'src/platformKit/inboxFeed/client.ts'
const WATCHER = 'src/platformKit/watcher/types.ts'
const PLATFORMS = 'src/cli/runner/helpers/platforms.ts'
const ROUTES = 'src/directApi/engine/client.ts'

export const gmail = {
  description: 'Gmail: the account session, its engine, its own answer recorded, and its wiring',
  specPath: 'docs/specs/gmail.md',
  codePaths: [SESSION, COMMAND, MAIL, FEED, PLATFORMS, ROUTES],
  anchors: {
    'REQ-GMAIL-01': [
      { kind: 'symbol', file: SESSION, name: 'GMAIL_PLATFORM' },
      { kind: 'symbol', file: SESSION, name: 'findGmailAccount' },
      { kind: 'symbol', file: SESSION, name: 'gmailGate' },
      { kind: 'string', file: SESSION, includes: 'GMAIL' },
    ],
    'REQ-GMAIL-02': [
      { kind: 'symbol', file: SESSION, name: 'runGmailEngine' },
      { kind: 'string', file: SESSION, includes: 'gmailApi' },
    ],
    'REQ-GMAIL-03': [
      { kind: 'symbol', file: SESSION, name: 'recordGmailSession' },
      { kind: 'symbol', file: COMMAND, name: 'gmailSessionCommand' },
    ],
    'REQ-GMAIL-04': [
      { kind: 'string', file: PLATFORMS, includes: 'gmail' },
      { kind: 'string', file: ROUTES, includes: 'gmail' },
    ],
    'REQ-GMAIL-05': [
      { kind: 'symbol', file: MAIL, name: 'gmailListCommand' },
      { kind: 'symbol', file: MAIL, name: 'gmailReadCommand' },
    ],
    'REQ-GMAIL-06': [
      { kind: 'symbol', file: MAIL, name: 'deliver' },
      { kind: 'symbol', file: MAIL, name: 'gmailSendCommand' },
      { kind: 'symbol', file: MAIL, name: 'gmailReplyCommand' },
      { kind: 'symbol', file: MAIL, name: 'gmailChangeCommand' },
    ],
    'REQ-GMAIL-07': [
      { kind: 'symbol', file: COMMAND, name: 'gmailWatchCommand' },
      { kind: 'symbol', file: SESSION, name: 'runGmailEngineLive' },
      { kind: 'string', file: WATCHER, includes: 'gmail' },
    ],
    'REQ-GMAIL-08': [
      { kind: 'symbol', file: FEED, name: 'feedCatchUp' },
      { kind: 'symbol', file: FEED, name: 'feedPosition' },
    ],
    'REQ-GMAIL-09': [
      { kind: 'symbol', file: MAIL, name: 'keepRead' },
      { kind: 'uses', file: MAIL, name: 'readSourceFor' },
      { kind: 'uses', file: MAIL, name: 'waitCaughtUp' },
    ],
  },
  rubrics: {
    'REQ-GMAIL-01': noul('Does findGmailAccount find the account through findPlatformAccount with GMAIL_PLATFORM, whose accountPlatform is GMAIL, and does gmailGate check it with platformGate before the engine runs?'),
    'REQ-GMAIL-02': noul('Does runGmailEngine run the account through runPlatformEngine with GMAIL_PLATFORM, whose engine is python/gmailApi/engine.py?'),
    'REQ-GMAIL-03': noul('Does the gmail session check command send nothing to Gmail beyond the check, and record the answer Gmail gave through recordGmailSession, which merges refreshed cookies for GMAIL_COOKIE_DOMAIN back into the row?'),
    'REQ-GMAIL-04': noul('Is gmail listed in PLATFORMS and PLATFORM_SITES, and does DIRECT_ROUTES have a gmailSession route for platform gmail?'),
    'REQ-GMAIL-05': noul('Do gmailListCommand and gmailReadCommand only ask the engine for its threads and read actions, never a write?'),
    'REQ-GMAIL-06': noul('Does deliver return a dry run without live, refuse live without approvedBy, and run the artifact check, the voice gate unless overGate or draft is set, and guardSend before the engine is asked to send, with no retry?'),
    'REQ-GMAIL-07': noul('Is gmailWatchCommand made by platformWatchCommand on the gmail engine, is gmail in WATCHER_PLATFORMS, and does storeFeedEvent push an email from a person with addPending while keeping a quiet one with source backfill?'),
    'REQ-GMAIL-08': noul('Does feedCatchUp ask the engine for what came since the earlier of the saved position and the gap start, store each message, and only then move the position?'),
    'REQ-GMAIL-09': noul('Does gmail read answer from log.db only when readSourceFor says so and none of quotes, saveTo or json is given, does keepRead leave drafts out and mark the conversation backfilled, and does deliver call waitCaughtUp before guardSend?'),
    unspecifiedBehavior: noul('Does the Gmail code call Gmail outside the engine and its governor, or record anything but the answer Gmail gave, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-GMAIL-01': MET,
    'REQ-GMAIL-02': MET,
    'REQ-GMAIL-03': MET,
    'REQ-GMAIL-04': MET,
    'REQ-GMAIL-05': MET,
    'REQ-GMAIL-06': MET,
    'REQ-GMAIL-07': MET,
    'REQ-GMAIL-08': MET,
    'REQ-GMAIL-09': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
