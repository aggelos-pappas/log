---
title: "Sessions: check and sign-in"
---

# Sessions: check and sign-in

Whether an account is signed in, and signing it back in, is one capability with one state, one gate and one machine on every surface: the CLI (`log sessions check`, `log sessions signIn`), the MCP tools (`sessionsCheck`, `sessionsSignIn`), the console's Connections page and the hosted relay. Slices 3 and 4 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md). Rules 6, 25 and 94.

### REQ-SESSIONS-01: One check state for every surface

`CHECK_STATES` (`src/platformKit/sessionCheck/types.ts`) is `signedIn`, `signInNeeded`, `stopped`, `unknown`, `checking` and `skipped`. A session check's verdict is one of them (never `checking`), the console's last check is one of them, and the web console reads the same names. Rows written before this (`succeeded`, `running`, `unavailable`) are read as `signedIn`, `checking` and `unknown` (`checkStateOfStored`). Facebook, which is checked in its browser, and a platform with no session check are `skipped` with their code (`browserCheckRequired`, `noSessionCheck`), and Facebook's next step is still its browser sign-in.

Checked by: code and SubQ

### REQ-SESSIONS-02: One gate decides which accounts may be checked

`sessionGate` (`src/platformKit/sessionCheck/client.ts`) refuses a deactivated account (`accountDeactivated`), an account whose status is banned, dead, restricted or checkpoint, or whose session is checkpoint, restricted, shadowSuspect or accountWarning, and one whose last check the platform refused and that no newer session check has replaced (`accountCheckStopped`). `sessionsCheck` (through `gateReport`), the console's Check (`checkRefusal`) and the sign-in machine (through its check) call it, so an account held stopped is never hit again (rule 94). The console's Browser check, opened by the owner by hand, passes `openedByOwner`, which lifts only the last-check rule.

Checked by: code and SubQ

### REQ-SESSIONS-03: The check machine owns "checking", and a crash leaves no stuck row

`sessionCheckMachine` (`src/platformKit/sessionCheck/machine.ts`) goes `gating` → `checking` → `recording` → `done`, or ends in `busy`, `refused` or `failed`; it is built with `setup()`, named guards and actions, and every invoke is a promise actor with `onError`. `gating` runs the gate, then claims the account in `log.db` (`claimCheck`: one transaction, the row holds `checking`, the pid and the start time); a row already `checking` under a live process is `busy` (`accountCheckBusy`), per account. A platform call that throws is recorded as `unknown` (`checkFailed`), never left `checking`. `readStoredChecks` first reconciles every `checking` row whose process is gone to `unknown` (`checkInterrupted`), as the jobs table does for a lost job. The check's state lives only in the machine and that row: no module singleton, no busy flag, no in-memory proofs (the console's browser verification proof is a `log.db` state row too). `runSessionCheck` runs it; the CLI, the MCP tool and the console all use it. The `sessions` command is `longRunning`, so a check of every account outlasting its wait runs as a job.

Checked by: code and SubQ

### REQ-SESSIONS-04: One sign-in machine

`signInMachine` (`src/platformKit/signIn/machine.ts`) goes `checking` → `signedIn` when the platform already says so, `stopped` when the gate or the platform refused, or on to `opening` (route browser) or straight to `saving` (route cookies); then `waitingForOwner` → `saving` → `rechecking` → `signedIn`, `signInNeeded`, `stopped` or `failed`. Named guards and actions, `setup()`, and every invoke has `onError`; a step that throws ends in `failed` with its code and nothing is retried. The actors are supplied by the caller (`signInMachineWith`). `runSignIn` (`src/platformKit/signIn/client.ts`) runs it until it ends or waits for the owner; a machine waiting for the owner is kept as its persisted snapshot in `log.db` (`logDbSignInStore`, thirty minutes) and resumed by the next call, which `done` (the owner has finished) moves on to close and save.

Checked by: code and SubQ

### REQ-SESSIONS-05: Routes per platform, from one table

`SIGN_IN_ROUTES` (`src/cli/launch/helpers/start.ts`) gives each platform its routes: `browser` for every platform with a browser (the owner signs in on the login screen and the session is saved from the browser), and `cookies`, the masked prompt, where the platform has one (X, LinkedIn, Slack). X has no browser, so it is cookies only. The first route is the default; a route the platform lacks is refused (`signInRouteUnavailable`).

Checked by: code and SubQ

### REQ-SESSIONS-06: A signed-out browser never overwrites a session

When an account's browser closes, `keepSession` (`src/cli/live/index.ts`) checks that the platform's own sign-in cookies or token are in it (`browserSessionGate`, from each platform's session shape) before `savePlatformSession` writes. When they are, it saves them with `sessionState` loggedIn and `sessionCheckedAt`; when they aren't, the stored session is left untouched. Either way the outcome is recorded (`recordSessionSave`), the sign-in machine's `saving` reads it back and returns it to the caller, and a refused save ends in `signInNeeded` saying nothing was saved.

Checked by: code and SubQ

### REQ-SESSIONS-07: Every surface calls the same machine

`log sessions signIn --account <a> [--platform <p>] [--route browser|cookies] [--done] [--wait <s>]` and its MCP tool `sessionsSignIn` (generated from the form) run `runSignIn` with the live actors (`signInActorsOf`: the check machine, `inspectStart` on the platform's login page, the viewer, `repl` stop, the recorded save, or the cookie command with its prompt). The console's Sign in (`accountSignIn`, methods cookies and browser) runs the same machine, the pasted cookies reaching the cookie command through the context's `cookiePrompts`, never by changing a module; its Browser check is offered for every platform with a browser, and closing that browser finishes a waiting sign-in (`finishConsoleSignIn`). The hosted relay lists `sessionsCheck`, `sessionsSignIn`, `instagramSessionCheck` and `slackSessionCheck` in `READ_TOOLS` and keeps `next`.

Checked by: code and SubQ

### REQ-SESSIONS-08: A login page off facebook.com is the owner's

`pageStateOf` (`src/browser/flow/helpers/pageState.ts`) resolves `loginForm` to Facebook's own sign-in only on facebook.com. On another platform's site it is `<platform>Login` (`platformLoginState`), whose next step is the owner signing in themself; on an unknown site it stays `loginForm` with the owner signing in.

Checked by: code and SubQ

### REQ-SESSIONS-09: A missing account is a structured `accountNotConfigured`

When no account by that name (on that platform, when one is given) is set up, `log sessions signIn` and `log sessions check --account` refuse with `accountNotConfigured` (`accountNotConfigured` in `src/platformKit/signIn/client.ts`), and the JSON answer is `{ ok: false, error: "accountNotConfigured", platform, account, next }`: the platform (null when none was given) and the step that adds the account (the console's Connections page, or `log localAccount add`). Through MCP the answer is always structured (`structuredContent.json`), so any host can show a connect step.

Checked by: code and SubQ

### REQ-SESSIONS-10: What the owner sees is decided from what the host declares

`sessionsSignIn` is one tool on the local and the hosted server. `signInCall` (`src/mcp/apps/signIn/client.ts`) runs it and, when the machine is waiting for the owner on a remote runtime, picks one rung per session (`signInRungOf`):

1. A host that draws MCP Apps gets the live browser inline: `structuredContent.view`, with the tool carrying `ui://log/browserView/<build>`, which is log's own sign-in card (REQ-MCP-33).
2. A host without MCP Apps that declares `elicitation.url` is asked to open the console link with `elicitation/create` in `mode: "url"`. On a legacy session the local server sends it as a server-initiated request; on revision 2026-07-28 both servers return it in an `InputRequiredResult` and finish when the client retries with the answer and the `requestState` (REQ-MCP-24). A legacy session on the hosted server, which answers each POST with one JSON body, gets rungs 1 and 3 only.
3. Every other host gets plain text with the same link.

A local runtime (stdio) keeps today's answer: the browser window on this machine, no link.

The link (`issueSignInLink`, `src/platformKit/signInLink/client.ts`) is the console's Connections page with an opaque token, never the stream URL. It holds no account, platform or secret, works once (`take` deletes the `signInLink` state row as it reads it), expires after ten minutes, and grants nothing by itself: the console's `signInLinkOpen` operation (`/api/console/signInLink` locally, `POST /teams/{teamId}/console/signInLink` hosted) needs the person's own console session and refuses anyone but the person the link was made for (`signInLinkNotYours`, which does not use the link up; `signInLinkInvalid` for an unknown, used or expired one). Hosted, that person is the dispatch authority's `actorUserId` on both sides; locally it is the machine's owner, and the local console serves loopback only. The page then opens that account's Browser check.

The hosted `sessionsSignIn` opens the browser in the workspace through the same `inspectStart` the console's `browserOpen` uses. `browserView`'s answer for a missing browser names `sessionsSignIn`, not `inspectStart`.

Checked by: code and SubQ

### REQ-SESSIONS-11: Page states are classified per platform

The live viewer classifies a page with `viewer_state` (`python/browser/viewerState.py`). On facebook.com, and on a site that is no platform's, it uses Facebook's own flow (`classify`) as before. On another platform's site a password field is `<platform>Login` and a one-time code field `<platform>TwoStep` (both take the owner's input); a checkpoint, disabled, suspended or locked address with neither field is `<platform>Stopped` (a stop, rule 94); anything else is `unknown`. Each platform has a fixture under `python/fixtures/loginPages/`, and its hosts match `PLATFORM_SITES`.

Checked by: code and SubQ

### REQ-SESSIONS-12: The live view's polling writes no hosted journal row

The bridge runs a tool in `UNJOURNALED_TOOLS` (`src/console/operations/types.ts`: the four browser-view app tools and the console's `browserFrame` and `browserState`) without writing an `operations` row (`unjournaled` in `connectOnce`, `src/runtime/bridge/client.ts`), so a view polling about twice a second writes nothing. Every other tool is journaled as before.

Checked by: code and SubQ

### REQ-SESSIONS-13: One live browser view in the chat, one in the console

In the chat the live browser is log's own sign-in card (`src/memory/map/app/connect`), whichever tool opened it: `showAround` with connect, `sessionsSignIn` or `browserView` (owner, 2026-12-24). The page in `src/mcp/apps/browserView/widget/main.ts` is no longer served to a chat. The console's browser dialog (`BrowserCheckDialog.tsx`) and that page mount `mountBrowserFrame` and build their state with `frameModel` from `src/mcp/apps/browserView/widget/view.ts`: one header (platform, account, browser badge, live pill), one address bar, one stage with the same waiting, signing-in, ready, view-unavailable and busy states, and one footer, styled by `FRAME_CSS` from the host's variables in light and dark. A page in view never reads "Waiting for page…": `addressText` says the page has no web address, and the dialog keeps the last address it saw for the same browser. `check:consoleParity` (`browserViewParityProblems`) fails when either surface stops importing the shared view or draws its own header, address bar or footer.

Checked by: code and SubQ

### REQ-SESSIONS-14: Showing a signed-in account's browser, and saving only what a browser wrote

`sessionsSignIn` with `open` opens a signed-in account's browser anyway (`showBrowserOf`, through `inspectStart` and its gates, hidden when streamed), so "show me the browser" reaches `browserView`. A run that never opened a browser saves nothing: `keepSession` returns before saving unless `browserWrote()` says the state file differs from what the run seeded. A detached `inspectStart` child is not refused by the job its own parent holds (`heldByOther` with `LOG_PARENT_PID`), and a tool a job calls in its own process (`sessionsSignIn` open calling `inspectStart`) is not refused by that job: `runGuarded` runs the job inside `jobScope`, and `gateDeps.busy` passes over the holder whose id is the scope's.

### REQ-SESSIONS-19: A sign-in browser nobody uses closes itself

A browser opened for the owner to sign in (`ownerSignsIn`) never waits on someone pressing a button. Once its page has been watched in a live view, `left_open` (`python/session/signInWatch.py`) closes it when no view has asked for a picture for `UNSEEN_SECONDS` (3 minutes: the card was left or the chat closed) or when it was not clicked or typed in for `UNTOUCHED_SECONDS` (10 minutes, card still open). A view whose window is hidden still asks every 45 seconds, so fetching a code from another app does not close it. A browser never watched in a view, or one with its own visible window (`LOG_BROWSER_WINDOW`), where typing is not seen by the view, keeps the 30 minute limit. Closing goes the usual way, so a session is saved only when the platform's own sign-in cookies are there (REQ-SESSIONS-06). The sign-in is then finished without the card: `settleWhenClosed` waits for the browser to go and `connectView` does it on the next look (`settleClosed`, `src/memory/map/app/connect/connectServer.ts`), both only while a sign-in is still held, so nothing is opened again.

Checked by: code

### REQ-SESSIONS-15: The owner drives the browser he opened

A browser opened for the owner to watch and drive (`showBrowserOf` and the console's `openBrowser` pass `ownerDriven` to `inspectStart`; `--ownerDriven` on `log inspect start`) is owner-driven when `browserInputMode` (`LOG_BROWSER_INPUT`, default `owner`) allows it (`ownerDrivenOf`). Its viewer reports `ownerDriven` in `/state`, takes clicks, keys, text and scrolls on every page (`BrowserViewer.input`), each recorded (REQ-SESSIONS-17), and `viewOf` gives `canInteract` on every phase but busy; a browser the agent opened keeps input to sign-in pages (`browserInputStopped`). The shared view's footer then reads `DRIVE_LABEL` (`phaseLabel`). The owner, 2026-11-20.

Checked by: code and SubQ

### REQ-SESSIONS-16: The live view never spins forever on a viewer that stopped answering

On Windows, asyncio's proactor closes a server's listening socket for good when one accept fails (`Accept failed on a socket`, WinError 64 from a client that reset before the accept finished), while the session process and its browser keep running; every later `/state`, `/frame`, `/ticket` and stream request is then refused. The viewer checks its listening socket every second (`BrowserViewer.keep`, `listening`) and listens again on the same port, or a new one, rewriting `browserViewer.json` with the same token and generation, so the views reconnect without a new browser. The widget never hides a failure behind "Connecting to browser…": a failed frame pull reads the page again (`pullFailure`), a stream that draws no frame in five seconds falls back to frame pulls, and a failure or an error thrown in its loop is shown as the card's status (`viewStatus`, `errorLabel`) until frames arrive again. `scripts/browserView/hostBench.py` fails when a surface drew no frame, and `BENCH_LIVE_ACCOUNT` runs it read-only against an account's open browser. The owner, 2026-11-20.

Checked by: code and SubQ

### REQ-SESSIONS-17: The owner's input is instant and only one view per account runs

A click, key, text or scroll from the live view goes straight to the page (`BrowserViewer.dispatch`, Playwright mouse and keyboard, no human-mouse glide) and `/input` answers at once, so the view never shows busy for the owner's own input and inputs never queue behind a recorded step. Each input is one line in the run's `inputs.jsonl` (typed text only by its length); the full `viewerInput` step (screenshot, snapshot, HAR slice, rea read later) is captured in the background once input goes quiet, 1 s after the address changed or 5 s otherwise (`captureLater`), and that capture is not reported as busy (`agentBusy`). An owner-driven browser takes input without the revision check; a browser the agent opened keeps it and the sign-in gate. Only one view per account streams: the Hermes host card keeps a per-window registry where the latest card for the account is live and the older ones collapse to "Live view moved to the latest message" (`liveCards`, `windowLiveCards`), other hosts' views claim their account over a `BroadcastChannel` (`liveClaim`), every view stops while scrolled out of sight, and the viewer keeps at most `STREAM_LIMIT` streams, telling the replaced one why (`streamEnded`) so it does not reconnect. The owner, 2026-11-20: clicks must feel like a normal browser, and old cards must not compete with the newest.

Checked by: code and SubQ
