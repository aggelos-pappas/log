import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const SESSION = 'src/youtube/account/session/client.ts'
const COMMAND = 'src/cli/youtube/index.ts'
const PLATFORMS = 'src/cli/runner/helpers/platforms.ts'
const ROUTES = 'src/directApi/engine/client.ts'

export const youtube = {
  description: 'YouTube: the account session, its engine, its own answer recorded, and its wiring',
  specPath: 'docs/specs/youtube.md',
  codePaths: [SESSION, COMMAND, PLATFORMS, ROUTES],
  anchors: {
    'REQ-YOUTUBE-01': [
      { kind: 'symbol', file: SESSION, name: 'YOUTUBE_PLATFORM' },
      { kind: 'symbol', file: SESSION, name: 'findYoutubeAccount' },
      { kind: 'symbol', file: SESSION, name: 'youtubeGate' },
      { kind: 'string', file: SESSION, includes: 'YOUTUBE' },
    ],
    'REQ-YOUTUBE-02': [
      { kind: 'symbol', file: SESSION, name: 'runYoutubeEngine' },
      { kind: 'string', file: SESSION, includes: 'youtubeApi' },
    ],
    'REQ-YOUTUBE-03': [
      { kind: 'symbol', file: SESSION, name: 'recordYoutubeSession' },
      { kind: 'symbol', file: COMMAND, name: 'youtubeSessionCommand' },
    ],
    'REQ-YOUTUBE-04': [
      { kind: 'string', file: PLATFORMS, includes: 'youtube' },
      { kind: 'string', file: ROUTES, includes: 'youtube' },
    ],
  },
  rubrics: {
    'REQ-YOUTUBE-01': noul('Does findYoutubeAccount find the account through findPlatformAccount with YOUTUBE_PLATFORM, whose accountPlatform is YOUTUBE, and does youtubeGate check it with platformGate before the engine runs?'),
    'REQ-YOUTUBE-02': noul('Does runYoutubeEngine run the account through runPlatformEngine with YOUTUBE_PLATFORM, whose engine is python/youtubeApi/engine.py?'),
    'REQ-YOUTUBE-03': noul('Does the youtube session check command send nothing to YouTube beyond the check, and record the answer YouTube gave through recordYoutubeSession, which merges refreshed cookies for YOUTUBE_COOKIE_DOMAIN back into the row?'),
    'REQ-YOUTUBE-04': noul('Is youtube listed in PLATFORMS and PLATFORM_SITES, and does DIRECT_ROUTES have a youtubeSession route for platform youtube?'),
    unspecifiedBehavior: noul('Does the YouTube code call YouTube outside the engine and its governor, or record anything but the answer YouTube gave, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-YOUTUBE-01': MET,
    'REQ-YOUTUBE-02': MET,
    'REQ-YOUTUBE-03': MET,
    'REQ-YOUTUBE-04': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
