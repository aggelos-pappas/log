import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const SESSION = 'src/fiverr/account/session/client.ts'
const COMMAND = 'src/cli/fiverr/index.ts'
const PLATFORMS = 'src/cli/runner/helpers/platforms.ts'
const ROUTES = 'src/directApi/engine/client.ts'

export const fiverr = {
  description: 'Fiverr: the account session, its engine, its own answer recorded, and its wiring',
  specPath: 'docs/specs/fiverr.md',
  codePaths: [SESSION, COMMAND, PLATFORMS, ROUTES],
  anchors: {
    'REQ-FIVERR-01': [
      { kind: 'symbol', file: SESSION, name: 'FIVERR_PLATFORM' },
      { kind: 'symbol', file: SESSION, name: 'findFiverrAccount' },
      { kind: 'symbol', file: SESSION, name: 'fiverrGate' },
      { kind: 'string', file: SESSION, includes: 'FIVERR' },
    ],
    'REQ-FIVERR-02': [
      { kind: 'symbol', file: SESSION, name: 'runFiverrEngine' },
      { kind: 'string', file: SESSION, includes: 'fiverrApi' },
    ],
    'REQ-FIVERR-03': [
      { kind: 'symbol', file: SESSION, name: 'recordFiverrSession' },
      { kind: 'symbol', file: COMMAND, name: 'fiverrSessionCommand' },
    ],
    'REQ-FIVERR-04': [
      { kind: 'string', file: PLATFORMS, includes: 'fiverr' },
      { kind: 'string', file: ROUTES, includes: 'fiverr' },
    ],
  },
  rubrics: {
    'REQ-FIVERR-01': noul('Does findFiverrAccount find the account through findPlatformAccount with FIVERR_PLATFORM, whose accountPlatform is FIVERR, and does fiverrGate check it with platformGate before the engine runs?'),
    'REQ-FIVERR-02': noul('Does runFiverrEngine run the account through runPlatformEngine with FIVERR_PLATFORM, whose engine is python/fiverrApi/engine.py?'),
    'REQ-FIVERR-03': noul('Does the fiverr session check command send nothing to Fiverr beyond the check, and record the answer Fiverr gave through recordFiverrSession, which merges refreshed cookies for FIVERR_COOKIE_DOMAIN back into the row?'),
    'REQ-FIVERR-04': noul('Is fiverr listed in PLATFORMS and PLATFORM_SITES, and does DIRECT_ROUTES have a fiverrSession route for platform fiverr?'),
    unspecifiedBehavior: noul('Does the Fiverr code call Fiverr outside the engine and its governor, or record anything but the answer Fiverr gave, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-FIVERR-01': MET,
    'REQ-FIVERR-02': MET,
    'REQ-FIVERR-03': MET,
    'REQ-FIVERR-04': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
