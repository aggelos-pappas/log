import type { BrowserBrand, BrowserCapabilities } from '../driver/types'

export const CAMOUWOLF_PATH_ENV = 'LOG_CAMOUWOLF_PATH'

export const camouwolfBrand = { label: 'Camouwolf', logo: '/logos/camouwolf.svg' } as const satisfies BrowserBrand

export const camouwolfCapabilities = {
  headedWindow: { status: 'built', how: 'launch_persistent_context with headless False; proxyGate refuses any other launch; streamed: off-screen args plus browserWindow.WindowKeeper' },
  proxyGate: { status: 'built', how: "proxyGate.chromium_launch() with Camouwolf's own env: gate_attached() checks the exit, then builds the only launch options (the account's proxy)" },
  selfCheck: { status: 'built', how: "the gate's launch_persistent_context guard runs _self_check before the caller gets the context" },
  sessionHar: { status: 'built', how: "Playwright's record_har_path, forced on the persistent context by the gate" },
  stepHar: { status: 'built', how: "harRecorder.Recorder, the inspect session's per-step HAR" },
  humanMouse: { status: 'built', how: 'HumanMouse on the Playwright page' },
  scrollMotion: { status: 'built', how: 'scrollMotion wheel trajectories on the Playwright page' },
  devicePinned: { status: 'notBuilt', how: "Camouwolf draws a device identity per launch from its fpgen model; the account's own profile folder, locale and timezone are pinned, its drawn fingerprint is not yet saved per account" },
  localePinned: { status: 'built', how: "the account's locale through Camouwolf's launch_options, --lang and the context locale; the self-check checks it" },
  sessionCarried: { status: 'built', how: "the account's own Camouwolf profile folder keeps its cookies; the saved session is carried in once when it has none" },
  sessionSaved: { status: 'built', how: 'saveState writes the context storage state, saved to the account store' },
  inspectSession: { status: 'built', how: 'python/browser/browserDriver.py open_camouwolf' },
  syncSessions: { status: 'notBuilt', how: 'publishSession, connectSession and profileSession still launch Camoufox (sync API)' },
  oneMachineAtATime: { status: 'notApplicable', how: 'the profile folder lives only where log-cli runs; there is no shared profile to open twice' },
  liveView: { status: 'built', how: "browserViewer.PageCast: Playwright's page screencast over Chromium CDP (Page.startScreencast)" }
} as const satisfies BrowserCapabilities
