---
title: "Specs"
---

# Specs

What log-cli must do, in order by domain: 67 domains, 788 requirements. Each one's anchors are proved against its code by the syntax tree on every commit, push and pull request (`bun run check:specs`). SubQ reads a requirement against its code only when asked (`bun run check:specs --subq`, rule 170). AGENTS.md keeps the rules by date; these pages are the same rules as they stand today. Written by `bun run docs:build` from the spec pages, not edited by hand.

## [Command shape](./commandShape.md)

Every log command has one shape: a command that acts on one platform starts with that platform (`log <platform> <command> …`), a command that works on any platform takes none, and an old form is refused with the form it became. Each command declares its platform and carries its full usage, and the reference and the diagrams are written from the code and checked against it. Rules 56, 59, 60, 63, 64 and 103 (rule 63 replaces rule 60's `log warmup <platform>` form, and rule 103 moves rule 56's generated section from the README to `docs/reference.md`).

- **REQ-COMMAND-01** A platform's command runs as log, the platform, then the command
- **REQ-COMMAND-02** An old form without the platform is refused with the form it became
- **REQ-COMMAND-03** A command named under the wrong platform is refused
- **REQ-COMMAND-04** A command that works on any platform takes no platform
- **REQ-COMMAND-05** A platform word with no command after it is refused
- **REQ-COMMAND-06** The old warm-up forms are refused with the form they became
- **REQ-COMMAND-07** Every command declares its platform
- **REQ-COMMAND-08** Every command carries its full usage
- **REQ-COMMAND-09** Every typed input form and flag is in the usage
- **REQ-COMMAND-10** Usage lines put the platform first
- **REQ-COMMAND-11** The reference and the diagrams are written from the code
- **REQ-COMMAND-12** The docs check refuses anything out of date
- **REQ-COMMAND-13** Every diagram parses as Mermaid
- **REQ-COMMAND-14** A command summary doesn't name one browser
- **REQ-COMMAND-15** A flag says its kind, range and shape
- **REQ-COMMAND-16** The CLI parses once into typed values
- **REQ-COMMAND-17** The tool schema says what run enforces
- **REQ-COMMAND-18** approvedBy is required on a live tool whose command needs it
- **REQ-COMMAND-19** Every form tool is driven through its command's own run
- **REQ-COMMAND-20** The reference lists typed flags from the input forms
- **REQ-COMMAND-21** Every tool has named inputs
- **REQ-COMMAND-22** Every console operation has a command twin

## [MCP server](./mcpServer.md)

The log MCP server is how every agent works with log-cli: it carries the owner's rules into the agent's context, serves the guides and the use cases, names on every tool the rules, guide and use cases it falls under, and the hooks keep agents on it. Active rules 47, 55, 73, 158, 163 and 176 govern current guidance. Retired citations are consolidated into active rules; historical snapshots never restore superseded scope.

- **REQ-MCP-01** The instructions carry the core rules, rule one first
- **REQ-MCP-02** The instructions send the agent to the full guide first
- **REQ-MCP-03** AGENTS.md is the resource log://agents
- **REQ-MCP-04** Every tool names the rules it falls under
- **REQ-MCP-05** Every tool names its guide
- **REQ-MCP-06** getGuide reads a guide or a use case
- **REQ-MCP-07** Every tool names the use cases that call it
- **REQ-MCP-08** Every tool declares Claude Code's result limit
- **REQ-MCP-26** Every tool result is capped at 40 KB with the flags that narrow it
- **REQ-MCP-09** The use-case review asks SubQ whether the use cases are stale, when run
- **REQ-MCP-10** A log command run by hand from a shell is refused
- **REQ-MCP-11** The terminal-only prompts are let through
- **REQ-MCP-12** A stale MCP server is said to the owner
- **REQ-MCP-13** Uncommitted local changes are said loudly
- **REQ-MCP-14** They are said at session start and whenever they change
- **REQ-MCP-18** Any command is found and run with logSearch, logGet and logCall
- **REQ-MCP-21** Every platform's tools carry the platform's name, and renamed tools still answer for one release
- **REQ-MCP-17** One warm context layer routes the owner's prompts and puts the play back after compaction
- **REQ-MCP-16** One router for the ask path and the prompt hook, and every play is a skill
- **REQ-MCP-15** The loaded use case is the caller's play, kept under a handle, and a send needs a play that names it
- **REQ-MCP-19** browserView shows an account's live browser where the person is, and only their own gated input reaches it
- **REQ-MCP-20** report draws a report from log's block catalog in every host, inline where the host can and as markdown where it can't
- **REQ-MCP-27** log's MCP App views draw in Hermes Desktop through one vendored host card (`::logapp`)
- **REQ-MCP-29** Relate is drawn in the log Map, never in a view of its own
- **REQ-MCP-30** Every log Map answer carries one normalized context list, and every view call is recorded
- **REQ-MCP-31** People are GenUI blocks: one person, a list of people, and who to reach out to
- **REQ-MCP-32** The log map is an MCP App that draws what log remembers and stays current
- **REQ-MCP-33** Cards are built on one grammar: a head, a body of parts and buttons
- **REQ-MCP-34** One typed route outcome separates the action from the presentation, and a switch reuses the result
- **REQ-MCP-22** Guides are scoped by capability and platform, fit every host, and say "the owner"
- **REQ-MCP-23** Every result carries its code, platform and capability
- **REQ-MCP-24** Both servers serve revision 2026-07-28 statelessly beside the older revisions
- **REQ-MCP-25** One gate pipeline for every path

## [The platform-neutral scorecard](./agnosticScorecard.md)

`bun run check:agnostic` measures, from the code alone, how far log is from one platform-neutral capability set ([platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md)), and fails a commit that makes any number worse than the committed baseline. Each slice of that plan lowers its numbers and lowers the baseline in the same change. Nothing is read from the network or from this machine's state: only the commands, the tool definitions, the committed flows, use cases, guides, skills, AGENTS.md and the source files.

- **REQ-AGNOSTIC-01** Every number is computed from the code
- **REQ-AGNOSTIC-02** A number worse than its baseline fails, and says which
- **REQ-AGNOSTIC-03** The baseline only moves down without an explicit flag
- **REQ-AGNOSTIC-04** It runs on every commit and in CI
- **REQ-AGNOSTIC-05** The measuring functions are tested over fixtures

## [Capabilities](./capabilities.md)

A capability is one thing log does on any platform, with one name and one input shape: `chatsList` lists an account's chats, `messagesRead` reads one chat, `messagesWatch` listens to an account's messages for a set time. The platform is an input, taken from the account when it isn't given, never a default. Each platform's own command stays the implementation. The design is [capabilitySchema.md](../proposals/capabilitySchema.md), slice 7 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md).

- **REQ-CAP-01** One capability table, bound to the commands that exist
- **REQ-CAP-02** The platform comes from the account
- **REQ-CAP-03** Canonical inputs become that platform's flags, or a refusal that contacts nothing
- **REQ-CAP-04** Each noun is one shared command, and its tools are generated like any other
- **REQ-CAP-05** The write capabilities run the platform command, gated as that platform tool

## [Platform actions](./platformActions.md)

An acting command (a send, a reaction, a voice note) runs through one shared machine with the same stages on every platform. Platforms supply what each stage does; the states, and what an outcome means, are the same everywhere. Slice 8 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md). Rule 6.

- **REQ-ACTION-01** One machine: gating, acting, confirming, then done, refused or uncertain
- **REQ-ACTION-02** The platform's answer decides, and a throw is never read as success
- **REQ-ACTION-03** Which commands run through it

## [Sessions: check and sign-in](./sessions.md)

Whether an account is signed in, and signing it back in, is one capability with one state, one gate and one machine on every surface: the CLI (`log sessions check`, `log sessions signIn`), the MCP tools (`sessionsCheck`, `sessionsSignIn`), the console's Connections page and the hosted relay. Slices 3 and 4 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md). Rules 6, 25 and 94.

- **REQ-SESSIONS-01** One check state for every surface
- **REQ-SESSIONS-02** One gate decides which accounts may be checked
- **REQ-SESSIONS-03** The check machine owns "checking", and a crash leaves no stuck row
- **REQ-SESSIONS-04** One sign-in machine
- **REQ-SESSIONS-05** Routes per platform, from one table
- **REQ-SESSIONS-06** A signed-out browser never overwrites a session
- **REQ-SESSIONS-07** Every surface calls the same machine
- **REQ-SESSIONS-08** A login page off facebook.com is the owner's
- **REQ-SESSIONS-09** A missing account is a structured `accountNotConfigured`
- **REQ-SESSIONS-10** What the owner sees is decided from what the host declares
- **REQ-SESSIONS-11** Page states are classified per platform
- **REQ-SESSIONS-12** The live view's polling writes no hosted journal row
- **REQ-SESSIONS-13** One live browser view in the chat, one in the console
- **REQ-SESSIONS-14** Showing a signed-in account's browser, and saving only what a browser wrote
- **REQ-SESSIONS-19** A sign-in browser nobody uses closes itself
- **REQ-SESSIONS-15** The owner drives the browser he opened
- **REQ-SESSIONS-16** The live view never spins forever on a viewer that stopped answering
- **REQ-SESSIONS-17** The owner's input is instant and only one view per account runs

## [Account watchers](./watchers.md)

Each signed-in account on a platform with a push channel has one watcher: one process that owns the account's socket, writes what it hears to log.db and relays it to every subscriber (rule 105). Its lifecycle is one XState machine with the same states on every platform; each platform supplies only how it connects and how its events read. Any harness starts the watchers through one command, and reads what they heard through one reader. Slice 10 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md). Rules 6, 105 and 123.

- **REQ-WATCH-01** One machine per account watcher
- **REQ-WATCH-02** How a watch ended decides its end state
- **REQ-WATCH-03** The watch commands run through it
- **REQ-WATCH-04** The state is kept in log.db and reconciled
- **REQ-WATCH-05** One start, called by every harness
- **REQ-WATCH-08** A watcher that dies comes back
- **REQ-WATCH-09** A live watcher restarts only for new code that has settled
- **REQ-WATCH-10** A gap is announced only when it lasts
- **REQ-WATCH-06** log watchers status, start and stop
- **REQ-WATCH-07** One reader for what was heard

## [Agent hooks](./agentHooks.md)

The agent hooks put log-cli's state in front of the agent (Claude Code or Codex) at the right moment and stop it from running log the wrong way. One hook list writes both hosts' files, and a check refuses a commit when the hooks, the CLI and the MCP tools drift apart. Rule 55 (with rule 54 for the page states the hooks resolve, and rule 26 for the live log).

- **REQ-HOOKS-01** One hook list writes both hosts' files
- **REQ-HOOKS-02** The check refuses a host file that differs from the list
- **REQ-HOOKS-03** SessionStart and every prompt say where every open browser is
- **REQ-HOOKS-04** After every log or shell call a known state gets its resolver
- **REQ-HOOKS-05** Stop holds the turn while a browser sits on a state log-cli resolves itself
- **REQ-HOOKS-06** A log run that would hide its lines is refused before it starts
- **REQ-HOOKS-07** Every hook script answers its event
- **REQ-HOOKS-08** Every command is an MCP tool or terminal-only
- **REQ-HOOKS-09** Every MCP tool is hooked
- **REQ-HOOKS-10** Every long-running tool points at the live log
- **REQ-HOOKS-11** Every resolver is a real call
- **REQ-HOOKS-12** Every platform's push channel reaches the agent through the inbox hook
- **REQ-HOOKS-13** One watcher process per account, never two
- **REQ-HOOKS-14** One owner per account, every other watch attaches to its relay
- **REQ-HOOKS-15** Only the session that claims a chat acts on it
- **REQ-HOOKS-16** The inbox is one database, read from cursors
- **REQ-HOOKS-17** An account behind is caught up by its owner, and sends wait for it
- **REQ-HOOKS-18** A refused catch-up resumes only on the owner's word
- **REQ-HOOKS-19** Every event is named before the owner sees it
- **REQ-HOOKS-20** A Discord, Slack or Instagram call names its chat, never its id
- **REQ-HOOKS-21** Claude Code's hooks reach log through the warm service, and only the refusals start a process
- **REQ-HOOKS-22** The hook service moves itself onto new code
- **REQ-HOOKS-23** Only the platform's refusal stops a catch-up
- **REQ-HOOKS-24** One harness table, one hook file per hook host
- **REQ-HOOKS-25** Each adapter answers in its harness's shape, cut to its limit
- **REQ-HOOKS-26** The prompt hook names the play when the service is down
- **REQ-HOOKS-27** The check runs every hook on scratch state, starting nothing
- **REQ-HOOKS-29** The prompt hook names the tools for the ask
- **REQ-HOOKS-30** The prompt router ranks plays, tools and skills by meaning as well as words
- **REQ-HOOKS-28** Setup installs the hooks for each harness it finds
- **REQ-HOOKS-31** The warm service never makes a hook wait on a walk, a git run or a second embed
- **REQ-HOOKS-32** A typo of a common word is never pointed at a chat
- **REQ-HOOKS-33** A typo-heavy prompt or one about building log names no play
- **REQ-HOOKS-34** An unchanged block is said once per session
- **REQ-HOOKS-35** A reply in a chat arrives with the thread it answers
- **REQ-HOOKS-24** A browser's page state and Stop block reach only the session that drives it

## [Inspect rule one](./inspectRuleOne.md)

Rule one of the stack: if we don't know, we do this. In `log inspect`, where flows are made to be run again and again, every step's internal API calls are taken out of its recording and decide what the step means. A step no known state names is collated with everything around it and read by SubQ, the reading is said loudly to the agent, the session keeps going until its goal is reached, and what went wrong is written as P.E.E. with its fix. Rule one at the top of AGENTS.md and rules 29, 73, 74, 75 and 76.

- **REQ-INSPECT-01** Every inspect step's internal API calls are taken out of its recording by code
- **REQ-INSPECT-02** Each exchange is timed in seconds from the step's first request
- **REQ-INSPECT-03** A step a known page state names is decided by that state
- **REQ-INSPECT-04** A step no known state names is read by SubQ
- **REQ-INSPECT-05** The step is collated into one bundle
- **REQ-INSPECT-06** SubQ's Decisions API reads it with subq-snap-1.1 and at most 128 questions
- **REQ-INSPECT-07** SubQ is asked what the step means, not what to do next
- **REQ-INSPECT-08** The reading comes first in the step's result
- **REQ-INSPECT-09** The page-state hook puts the reading into the agent's context
- **REQ-INSPECT-10** A recorded step can be read again
- **REQ-INSPECT-11** An inspect session has a goal
- **REQ-INSPECT-12** The goal is reached when a step's reading says so
- **REQ-INSPECT-13** The Stop hook holds the turn until the goal is reached
- **REQ-INSPECT-14** The goal is put into the agent's context when it changes
- **REQ-INSPECT-15** A step that went wrong needs its finding before the next step
- **REQ-INSPECT-16** A finding is Point, Evidence and Explain
- **REQ-INSPECT-17** Once the goal is reached, every finding says how it was fixed
- **REQ-INSPECT-18** Findings are kept in the run
- **REQ-INSPECT-19** What only a person can clear never holds the turn
- **REQ-INSPECT-20** The hook holds the turn once per unchanged state

## [Page states](./pageStates.md)

A known state is resolved, never a reason to stop. When an open browser lands on a page log-cli already knows (a checkpoint's first page, a text captcha, the Remember password prompt, the login form, two-step, "automated behaviour"), its resolver runs, and only what a person must clear stops an account. A Claude Code hook reads the latest step of every open browser and puts the state and its resolver into the agent's context, and the Stop event keeps the turn going while a browser sits on a state log-cli resolves itself. Rule 54 and the page-state part of rule 55, with rule 73 (the internal API answer decides) and rule 77 (a state that needs nothing).

- **REQ-STATE-01** One map names the known page states
- **REQ-STATE-02** The internal API answer decides a state that has one
- **REQ-STATE-03** A checkpoint's first page is never pressed through
- **REQ-STATE-04** A text captcha is solved
- **REQ-STATE-05** The Remember password prompt is passed with Not now
- **REQ-STATE-06** The login form signs in and two-step types the code
- **REQ-STATE-07** "Automated behaviour" is dismissed
- **REQ-STATE-08** Any other checkpoint page stops the account
- **REQ-STATE-09** Only what a person must clear stops an account
- **REQ-STATE-10** A state that needs nothing is not resolved
- **REQ-STATE-11** The hook runs on four events
- **REQ-STATE-12** A session start and every prompt say where every open browser is
- **REQ-STATE-13** After a tool call a known state gets its resolver
- **REQ-STATE-14** A failed step is an unconfirmed page
- **REQ-STATE-15** The Stop event keeps the turn going on a state log-cli resolves
- **REQ-STATE-16** The turn is never held twice on the same unchanged state

## [Flows](./flows.md)

A procedure recorded with `log inspect` becomes the whole pipeline, not a one-off: the recording is turned into a flow definition, the flow gets its documentation and an XState machine, it runs on any account, and every saved flow is an MCP tool of its own. A flow is deterministic: each control is picked by one scored match, never by a page's exact wording or a person stepping in, and every step waits for the call it must cause and checks its answer before the next one fires. Rules 31 and 79.

- **REQ-FLOW-01** An inspect recording is turned into a saved flow
- **REQ-FLOW-02** Each step's control is taken from the snapshot it acted on
- **REQ-FLOW-03** Each step's confirming request is taken from what it sent
- **REQ-FLOW-04** Each step keeps rea's evidence
- **REQ-FLOW-05** Every flow has its documentation
- **REQ-FLOW-06** A flow is an XState machine
- **REQ-FLOW-07** A flow is a dry run unless --live
- **REQ-FLOW-08** Every saved flow is an MCP tool of its own
- **REQ-FLOW-09** A control is one scored match by role, then name
- **REQ-FLOW-10** The match is inside the dialog the step names
- **REQ-FLOW-11** Two equal matches are refused
- **REQ-FLOW-12** No match is controlMissing
- **REQ-FLOW-13** A disabled control is waited for
- **REQ-FLOW-14** Every step waits for the call it must cause
- **REQ-FLOW-15** The answer is checked before the next step
- **REQ-FLOW-16** Known overlays are cleared before the first click
- **REQ-FLOW-17** An overlay that stays stops the flow

## [Runs and rea](./runsAndRea.md)

Every browser action records a raw HAR of everything it did, and rea reads it. What each platform's client does is written up as one doc per request, by platform and then domain, built from the runs by `log capture docs` (shared: it reads every platform's runs) with rea reading each request's code. A run is deleted once it is analysed, and what it taught is kept. Rules 22, 27, 48, 66 and 85, with rule 73 (a step's exchanges are kept past the prune).

- **REQ-RUNS-01** Every browser context records a raw HAR
- **REQ-RUNS-02** A browser without a capture folder is refused
- **REQ-RUNS-03** rea settles every run's capture
- **REQ-RUNS-04** The capture is split per step and each step is read
- **REQ-RUNS-05** Facebook's requests are documented by domain
- **REQ-RUNS-06** rea reads each Facebook request's code
- **REQ-RUNS-07** Every browser platform's calls go through rea
- **REQ-RUNS-08** A doc keeps every row its pruned runs gave
- **REQ-RUNS-09** The docs gate refuses undocumented or unread requests
- **REQ-RUNS-10** A run may go only once it is analysed
- **REQ-RUNS-11** Pruning is a dry run unless --apply
- **REQ-RUNS-12** Every step's exchanges are taken out before a run goes
- **REQ-RUNS-13** What a run taught is kept
- **REQ-RUNS-14** The storage hook warns before the disk fills
- **REQ-RUNS-15** A request doc names its own platform and machines

## [Browser gate](./browserGate.md)

Before an account's browser loads anything, it goes through one gate: a headed launch, the account's proxy with its exit in the account's country, the account's one device, the locale of its home country, and a self-check in the page and a worker. The gate is `python/browser/proxyGate.py`, with the run's device and home prepared by `prepareRun`. Rules 11, 12, 15, 16, 17 and 92, with rule 84 for platforms that run without a proxy.

- **REQ-GATE-01** A Camoufox launch is never headless
- **REQ-GATE-02** The caller can only pass the options the gate allows
- **REQ-GATE-03** A launch that did not go through the gate is refused
- **REQ-GATE-04** No browser opens without the account's proxy
- **REQ-GATE-05** A Facebook account never runs direct
- **REQ-GATE-06** The exit IP must be in the account's country
- **REQ-GATE-07** An exit with no known timezone is refused
- **REQ-GATE-08** A proxy too slow to reach Facebook is refused
- **REQ-GATE-09** The first launch makes the account's one device
- **REQ-GATE-10** Every later launch replays the stored device
- **REQ-GATE-11** An unreadable stored device is refused
- **REQ-GATE-12** The locale comes from the home country's table
- **REQ-GATE-13** The pinned locale reaches the launch
- **REQ-GATE-14** The timezone must be the exit IP's, in page and worker
- **REQ-GATE-15** The language and Intl locale must be exactly the pinned locale
- **REQ-GATE-16** The language list must start with the pinned languages
- **REQ-GATE-17** The browser's exit IP is the one the gate checked, or in its country and timezone
- **REQ-GATE-18** A failed self-check stops the browser before Facebook loads
- **REQ-GATE-19** Brave opens through the same gate, in the account's own profile
- **REQ-GATE-20** Every engine spec carries the account's route
- **REQ-GATE-21** Every client in an engine goes out through that route
- **REQ-GATE-22** A direct platform's account with a proxy opens its browser through it
- **REQ-GATE-23** A new way out without the route is refused by a check

## [Launch budget](./launchBudget.md)

Before a run opens an account's browser, `prepareRun` checks when it may open: at most 8 launches a local day and at least 10 minutes apart. `--now` skips the gap only, and only the owner resets the count, with `log facebook account resetOpens`. Rules 24, 30 and 37.

- **REQ-LAUNCH-04** At most 8 launches a local day
- **REQ-LAUNCH-05** Launches are at least 10 minutes apart
- **REQ-LAUNCH-06** A launch counts once it passed the self-check
- **REQ-LAUNCH-07** The day is the account's local day
- **REQ-LAUNCH-08** --now skips only the 10-minute gap
- **REQ-LAUNCH-09** Only a publish against the saved fixture form is not counted
- **REQ-LAUNCH-10** resetOpens writes one dated line and deletes nothing
- **REQ-LAUNCH-11** Launches before the latest reset stop counting
- **REQ-LAUNCH-12** resetOpens is refused while a browser is open

## [AdsPower](./adsPower.md)

AdsPower is the account's browser. Each account holds one AdsPower profile, linked on its account row, which keeps its own fingerprint and cookies but never the proxy or the login. log opens it through the same gate and self-check as every browser and drives it with Playwright over CDP. A deactivated account, or one whose home is not in `LOG_ADSPOWER_HOMES`, gives its profile back. Rules 42, 44, 59, 78 and 84.

- **REQ-ADSPOWER-01** Each account is linked to one profile
- **REQ-ADSPOWER-02** A profile holds no proxy
- **REQ-ADSPOWER-03** AdsPower is deprecated: an account opens on it only when it names it
- **REQ-ADSPOWER-04** An account without a profile is refused
- **REQ-ADSPOWER-05** The gate runs before the proxy goes on
- **REQ-ADSPOWER-06** The proxy goes on only to open
- **REQ-ADSPOWER-07** The proxy comes off at close
- **REQ-ADSPOWER-08** The profile starts headed
- **REQ-ADSPOWER-09** Playwright drives it over CDP
- **REQ-ADSPOWER-10** The self-check and the session HAR run on it
- **REQ-ADSPOWER-11** The profile keeps its own cookies
- **REQ-ADSPOWER-12** A deactivated account gives its profile back
- **REQ-ADSPOWER-13** Setting DEACTIVATED gives the profile back at once
- **REQ-ADSPOWER-14** The sync releases before it creates
- **REQ-ADSPOWER-15** Only the homes in LOG_ADSPOWER_HOMES hold a profile
- **REQ-ADSPOWER-16** Moving an account off a browser keeps its session and is confirmed by the platform

## [Account lifecycle](./accountLifecycle.md)

Every account runs one lifecycle machine (`lifecycleMachine`, XState) that holds one browser open for the account's day: an onboarding lane (proxy, sign-in, account check, profile, name, location, a day's warm-up) and a host lane (open, watching, acting, resting). The browser opens once a local day, every action is a tab in it, and it closes only for a logged reason. An open browser that lands on a `/checkpoint` page deactivates its account. Rules 35 and 82.

- **REQ-LIFE-01** An account's status picks where the machine starts
- **REQ-LIFE-02** The browser is opened only when it is not already open
- **REQ-LIFE-03** The browser opens at most twice a local day
- **REQ-LIFE-04** An action runs in the open browser
- **REQ-LIFE-05** Every close is logged with its reason
- **REQ-LIFE-07** Shutdown and a lost account close the browser
- **REQ-LIFE-08** A restriction or a ban closes the browser
- **REQ-LIFE-09** A crash is logged and the browser is opened again
- **REQ-LIFE-10** Onboarding runs its steps in order in the open browser
- **REQ-LIFE-11** The warm-up takes a day
- **REQ-LIFE-12** A sign-out goes back to signing in, twice at most
- **REQ-LIFE-13** A checkpoint page deactivates the account
- **REQ-LIFE-14** Every open account browser is watched for a checkpoint
- **REQ-LIFE-15** An account already deactivated is left as it is
- **REQ-LIFE-16** A checkpoint closes the browser and ends the lifecycle

## [Proxies](./proxies.md)

Every Facebook account goes out through its own proxy, kept as one URL on the account's row in the local account store whichever provider it came from. log-cli reads the provider from the proxy's host, gives an account a proxy from 2Captcha or Byteful in its home city after checking it, sets the proxy speed limit per run, meters each account's proxy traffic against a 24 hour budget, and never buys from a provider. Rules 33, 43, 51 and 52 (rule 52 widens rule 43 to Byteful).

- **REQ-PROXY-01** --proxyMs sets the speed limit for one run
- **REQ-PROXY-02** The speed limit defaults to 2500 ms
- **REQ-PROXY-03** The provider is read from the proxy's host
- **REQ-PROXY-04** An assigned proxy is checked before it is saved
- **REQ-PROXY-05** Byteful gives a sticky 24 hour residential proxy in the home city
- **REQ-PROXY-06** Deactivated and non-Facebook accounts get no proxy
- **REQ-PROXY-07** log-cli never buys from a provider
- **REQ-PROXY-08** Each account has a 24 hour traffic budget of 1 GB by default
- **REQ-PROXY-09** A warm-up over its budget does not start
- **REQ-PROXY-10** The Reels warm-up checks its traffic every 5 reels and stops at the budget
- **REQ-PROXY-11** Each run's traffic is recorded
- **REQ-PROXY-12** A proxy is metered by its own provider, a static IP is not

## [Facebook groups](./facebookGroups.md)

Facebook group listening is OpenMagpie's triage job: an account joins a group, OpenMagpie polls it through log-cli's worker (`log facebook poll --request`), keeps every post and sends on only the matches. log-cli writes only the group's read state, to the group record. Group records were kept in Twenty, which log no longer uses, so the join, read and poll commands are retired until they are rebuilt on log.db (#339). A group's members are read from its People tab, a scroll at a time, into files on disk. Rules 65 and 77 (rule 65 replaces rules 61 and 62).

- **REQ-GROUP-01** The poll worker answers OpenMagpie's groups.search
- **REQ-GROUP-02** Each group is read in an open browser of an account in it
- **REQ-GROUP-03** A poll clicks nothing and reads no comments
- **REQ-GROUP-04** A sign-in problem is auth_required to OpenMagpie
- **REQ-GROUP-05** Only the group's read state and identity are written to the group record
- **REQ-GROUP-06** The cursor moves only when the feed read finished
- **REQ-GROUP-07** Members are read from the People tab, nothing clicked
- **REQ-GROUP-08** Members come from the page and each scroll's refetch answer
- **REQ-GROUP-09** It says up front how long it will take
- **REQ-GROUP-10** secondsPerScroll is the wait before each scroll
- **REQ-GROUP-11** It stops at the count, the end of the list or maxScrolls
- **REQ-GROUP-12** --owners keeps owners and pages
- **REQ-GROUP-13** Members go to files, never to a stored record
- **REQ-GROUP-14** A members page that answered is a known state that needs nothing

## [Warm-up](./warmup.md)

The warm-up makes an account look used before it sells: five Facebook activities run as recorded flows (`log facebook warmup stages`), and the Reels activity (`log facebook warmup reel`) watches reels the way a real person with the account's persona would, each step checked against what it must achieve. Rules 36, 49 and 50, with the command forms of rules 60 and 63 and the code layout of rule 64.

- **REQ-WARMUP-01** The stages are the five warm-up activities, each a flow of its own
- **REQ-WARMUP-02** Recording turns each activity into a flow, never from a broken recording
- **REQ-WARMUP-03** Running needs every flow recorded, and runs them in turn in one browser
- **REQ-WARMUP-04** A checkpoint, login wall or restriction stops the stages
- **REQ-WARMUP-05** Each stage event goes to the stage log
- **REQ-WARMUP-06** Reels start with the sound on
- **REQ-WARMUP-07** Every Reels step says what it must achieve
- **REQ-WARMUP-08** The comments are scrolled over the panel
- **REQ-WARMUP-09** Each run writes the outline of the steps that did not work
- **REQ-WARMUP-10** A drawn session skips most reels after a glance
- **REQ-WARMUP-11** Likes need --likes, clicks need --live
- **REQ-WARMUP-12** One persona, one real viewer and one pack per account
- **REQ-WARMUP-13** SubQ reads each reel from its frame
- **REQ-WARMUP-14** The watch is the viewer's real play scaled by the interest effect
- **REQ-WARMUP-15** The watch counts from when the reel landed
- **REQ-WARMUP-16** At most one action per reel, by its score
- **REQ-WARMUP-17** A close call is settled by SubQ's pick
- **REQ-WARMUP-18** rea reads each step without holding up the next

## [X session](./xSession.md)

How log-cli talks to X: directly, with no proxy, through one curl_cffi client per account that lives in one engine host, one call at a time, spaced the way X's own web app spaces them, and signed with X's live operation ids. Rules 80, 81, 104, 105, 110 and 113.

- **REQ-XSESSION-01** An X account calls X directly, with no proxy
- **REQ-XSESSION-02** twikit goes out as curl_cffi impersonating log's one browser
- **REQ-XSESSION-03** One call per account at a time
- **REQ-XSESSION-04** Sends are spaced 4 to 11 seconds, reads 0.8 to 2.5 seconds
- **REQ-XSESSION-05** The transaction key is kept for 3 hours
- **REQ-XSESSION-06** Every X call goes through the account's one engine host
- **REQ-XSESSION-07** The host keeps one client for the account
- **REQ-XSESSION-08** A second host cannot start
- **REQ-XSESSION-09** A call that cannot reach the host is refused, never run on its own
- **REQ-XSESSION-10** The host closes when idle for 30 minutes or for new code
- **REQ-XSESSION-11** A call to a restarting session waits for the new one
- **REQ-XSESSION-12** A closing session drops its connections and exits at once
- **REQ-XSESSION-13** webClient writes X's live operation table
- **REQ-XSESSION-14** Every GraphQL call uses X's live id and exactly X's switches
- **REQ-XSESSION-15** webClient also saves X Chat's own app

## [Write budgets](./writeBudgets.md)

How many times an account may write on its platform in a day, how the owner can push one call past the account's governor, and how a refusal stops an account instead of being pushed through. Every direct-API engine (X, Discord, LinkedIn, Reddit and any new platform) runs each call through the account's own governor. Rules 86, 91, 94, 96, 101 and 102.

- **REQ-BUDGET-01** Each platform has its own daily write budget
- **REQ-BUDGET-02** Every engine run carries the platform's budget
- **REQ-BUDGET-03** The governor's write cap is the platform's budget
- **REQ-BUDGET-04** Every call goes through the account's governor first
- **REQ-BUDGET-05** Only an X call with force set goes past the governor
- **REQ-BUDGET-06** --force is for that call or that run only
- **REQ-BUDGET-07** A forced answer says what it went past
- **REQ-BUDGET-08** The governor still counts a forced request
- **REQ-BUDGET-09** A throttle or block answer pauses the account
- **REQ-BUDGET-10** A Discord 429 stops the read and is never retried
- **REQ-BUDGET-11** A 429 on a session check is a throttle, not a session
- **REQ-BUDGET-13** A refusal stops the whole Discord read
- **REQ-BUDGET-14** The X watch leaves half of each hour and day for what the owner starts
- **REQ-BUDGET-12** LinkedIn goes out as curl_cffi impersonating Chrome

## [X queue](./xQueue.md)

An X account sends more than one thing only through its queue (`log twitter queue send|show|change|drop`, MCP `twitterQueueSend`, `twitterQueueSendLive`, `twitterQueueShow`, `twitterQueueChange`, `twitterQueueDrop`), at random times, one queue and one run per account, a refusal from X stops the run, and the queue hook puts what the run did in front of the agent. Rules 94, 104, 107 and 114.

- **REQ-QUEUE-01** Every planned send gets a random time at least minGap apart
- **REQ-QUEUE-02** A run refuses a queue that is not approved as it stands
- **REQ-QUEUE-03** A run sends one item at a time, in time order
- **REQ-QUEUE-04** Two sends are never closer than minGap
- **REQ-QUEUE-05** One run per queue
- **REQ-QUEUE-06** queue add hands new items to a running run
- **REQ-QUEUE-07** The run takes additions in as it waits and fits them minGap apart
- **REQ-QUEUE-08** An addition due sooner goes first
- **REQ-QUEUE-09** One queue holds every kind of send
- **REQ-QUEUE-10** --keepOpen keeps the run going for more
- **REQ-QUEUE-21** An account has one queue and one run, and send is the only way in
- **REQ-QUEUE-22** Nobody gets two versions, and nobody gets the same words twice
- **REQ-QUEUE-23** What a stopped run left waiting goes out only when asked
- **REQ-QUEUE-11** The hook reads each queue's log since this session's last look
- **REQ-QUEUE-12** Held items, sends, refusals, stops and starts go into the agent's context
- **REQ-QUEUE-13** The hook says what to do
- **REQ-QUEUE-14** A refusal from X stops the run, and only a network drop is tried again
- **REQ-QUEUE-15** A reply goes only to an author with 1500 followers or fewer
- **REQ-QUEUE-20** The house-style check leaves version numbers and addresses alone, and a local problem holds the item, not the run
- **REQ-QUEUE-16** A queue sends voice notes, and a dm or voice item is judged against its tweet
- **REQ-QUEUE-17** A locked log.db is waited out, and a dm that stopped part-way carries on at the next line
- **REQ-QUEUE-18** A chat that is taken is put off, and the run goes on
- **REQ-QUEUE-19** Every refusal of the send-time gate holds the item

## [Full context before a send](./fullContext.md)

Before anything goes to a person on X, log reads that person's full context through the tool: their whole thread, read from X, and what they did on the account's posts. It reads both again right before each queued send and holds the item when anything happened since it was drafted. Rule 109, with rule 110's notification freshness.

- **REQ-CONTEXT-01** twitterDms with a handle gives the thread and the person's activity
- **REQ-CONTEXT-02** Activity names what they did and their words
- **REQ-CONTEXT-03** Notifications are read again only when older than 2 minutes
- **REQ-CONTEXT-04** The queue reads the context again from the .db before each send
- **REQ-CONTEXT-05** Changes are counted since the item was drafted
- **REQ-CONTEXT-06** An item whose context changed is held, not sent
- **REQ-CONTEXT-07** A held item is put back only with queue edit
- **REQ-CONTEXT-08** An item cannot be edited while its run is going
- **REQ-CONTEXT-09** A like and the parts of a split dm ride on their send's context read
- **REQ-CONTEXT-10** The context before a send is read from the .db once the account has caught up
- **REQ-CONTEXT-11** A read for one chat or person answers from the .db, and the platform only fills it
- **REQ-CONTEXT-12** Who wrote last is one rule over the .db, in time order, on every platform

## [Voice gate](./voiceGate.md)

Every message log sends as the owner passes the voice gate first (`log voice`, MCP `voice`). The gate asks SubQ whether the owner typed it himself, reading his own writing across all his conversations. Rules 90, 98, 111 and 112.

- **REQ-VOICE-01** Every draft is read against the owner's writing across all his conversations
- **REQ-VOICE-02** A chat with the person adds that chat's evidence
- **REQ-VOICE-03** Phrases the owner never says fail the draft
- **REQ-VOICE-04** A first message is only the opener
- **REQ-VOICE-05** A draft with AI artifacts fails
- **REQ-VOICE-06** A draft passes on one calibrated score and three hard blocks
- **REQ-VOICE-07** A draft written in word pairs the owner has never written fails
- **REQ-VOICE-20** A draft written on several lines is graded as the messages it sends
- **REQ-VOICE-21** A subject he has never written about never counts against his voice
- **REQ-VOICE-22** Outside X, his X guide is scoped to his vocabulary
- **REQ-VOICE-08** The vendored watermark scrambler reads every draft
- **REQ-VOICE-09** The gate runs inside every send and refuses a failing draft
- **REQ-VOICE-10** The chat's context is ranked for the moment and given in full
- **REQ-VOICE-11** Embeddings are stored once in the .db, and only a verdict and the calibration beside them
- **REQ-VOICE-12** The gate inside a send reads the owner's real replies in that chat
- **REQ-VOICE-13** A voice note is graded as spoken and must build on the conversation
- **REQ-VOICE-14** the owner can send one message over the gate's refusal, on every platform
- **REQ-VOICE-19** A task is gated as a brief, and its files go with it
- **REQ-VOICE-18** A draft that was just gated is not sent to SubQ again
- **REQ-VOICE-17** A refused draft says where to look before it is rewritten
- **REQ-VOICE-16** No two messages read alike
- **REQ-VOICE-15** Every send and voice note is gated against the room it goes to
- **REQ-VOICE-23** Every chat the owner sends to has one card, built only from that chat
- **REQ-VOICE-24** The writer and the gate read the card first
- **REQ-VOICE-25** An answer is owed only when the card says it waits on the owner, and their line is under a day old
- **REQ-VOICE-26** A chat with history is judged on that history
- **REQ-VOICE-27** No Jina call inside the gate waits more than a few seconds
- **REQ-VOICE-28** The grounding pack comes before any draft
- **REQ-VOICE-29** One voice score with fixed written weights
- **REQ-VOICE-30** The threshold is calibrated on his own held-out replies
- **REQ-VOICE-31** The same text gets the same verdict at gate and at send
- **REQ-VOICE-32** Options are graded together and ranked
- **REQ-VOICE-33** A draft that mirrors them more than he does loses
- **REQ-VOICE-34** Not an AI tell comes from the detector trained on him
- **REQ-VOICE-35** The chat is found however its id is written, and a first message is only one with nothing between them
- **REQ-VOICE-36** His own sent words are never an AI tell
- **REQ-VOICE-37** A server channel send is gated against the channel as it is now
- **REQ-VOICE-39** A broken index of his replies is said and built again
- **REQ-VOICE-38** A server channel answer is short, new and knows its age

## [AI tells and watermark](./aiTells.md)

Every X and Discord send's copy is read for what AI chat interfaces leave in text (the watermark reading), and every draft the voice gate reads is also read for AI phrasing against curated lists and the owner's own writing. Rules 111 and 112.

- **REQ-AITELLS-01** The reading is clean, stylistic or artifacts
- **REQ-AITELLS-02** planSend refuses copy with artifacts
- **REQ-AITELLS-03** The plan carries the reading and every send logs it
- **REQ-AITELLS-13** A Discord send is read the same way before anything goes out
- **REQ-AITELLS-04** vale-ai-tells rules run on the draft
- **REQ-AITELLS-05** The index embeds every literal phrase with Jina
- **REQ-AITELLS-06** Phrases quoted on X are kept only when close to a curated one
- **REQ-AITELLS-07** the owner's own p50 and p99 are measured
- **REQ-AITELLS-08** Vale rules the owner uses himself are muted
- **REQ-AITELLS-09** Phrases the owner says himself never fail a draft
- **REQ-AITELLS-10** Each chunk's closest AI phrase is found and reranked
- **REQ-AITELLS-11** A draft closer to AI phrasing than the owner's p99 fails
- **REQ-AITELLS-12** The Jina index is read only when asked for
- **REQ-AITELLS-14** The training corpus lives in log.db
- **REQ-AITELLS-15** Fresh drafts are paired with his real reply and capped in spend
- **REQ-AITELLS-16** An over-use profile and structural habits, each with his own phrasing
- **REQ-AITELLS-17** A small classifier head trained in Python and applied in TypeScript
- **REQ-AITELLS-18** One line per length band, set on his held-out messages
- **REQ-AITELLS-19** The reading names the words and habits beside his phrasing

## [Message split and the opener](./messageSplit.md)

How a message to a person goes out: a draft on several lines goes out one message per line in every chat, a one-line draft is split the way the owner writes in that chat, and a first message is gated as the opener as a whole before any of it is sent. Rules 90 and 98.

- **REQ-SPLIT-01** A draft on several lines goes out one message per line
- **REQ-SPLIT-02** --asOne sends it as one message
- **REQ-SPLIT-03** A one-line draft is split the way the owner writes in that chat
- **REQ-SPLIT-04** The parts go out with his usual gap
- **REQ-SPLIT-05** Every chat splits the same way
- **REQ-SPLIT-06** A part that is not sent stops the rest
- **REQ-SPLIT-09** The line gap is the gap, and the governor doesn't stack its own on it
- **REQ-SPLIT-08** A send stops the moment they write back
- **REQ-SPLIT-07** A first message is gated whole as the opener

## [X Chat](./xChat.md)

X Chat is X's encrypted DM inbox, separate from the old DM API. log reads it only through its own engine and vendored twikit, with the account's PIN from its account row, uses it to keep cold dms away from people the owner already talks to, and treats a reaction or a read receipt as a follow-up to send. Rules 87, 88 and 100.

- **REQ-XCHAT-01** A dm queue check reads the account's X Chat inbox
- **REQ-XCHAT-02** A pending dm to someone already in a conversation is dropped
- **REQ-XCHAT-03** A failed X Chat read refuses the check
- **REQ-XCHAT-04** --skipXChatCheck is the only way past it
- **REQ-XCHAT-05** X Chat is unlocked with the account's PIN from its account row
- **REQ-XCHAT-06** The PIN is saved only from a masked prompt, after it unlocks
- **REQ-XCHAT-07** A person's old DM thread and X Chat thread are one conversation
- **REQ-XCHAT-08** A reaction as their last event is a follow-up
- **REQ-XCHAT-09** A read receipt past the owner's last message is a follow-up
- **REQ-XCHAT-10** --waiting lists the follow-ups apart
- **REQ-XCHAT-11** twikit sends in X Chat the way X Chat's own app does
- **REQ-XCHAT-12** A dm can go to an X Chat group
- **REQ-XCHAT-13** Everyone in the inbox list is named
- **REQ-XCHAT-14** A dm X refuses on the old route goes through X Chat, starting the chat when there is none
- **REQ-XCHAT-15** A dm with a video or picture goes through X Chat as an attachment
- **REQ-XCHAT-16** A catch-up never takes the live watcher's keys
- **REQ-XCHAT-17** A message that doesn't open is kept, named and tried within a bound
- **REQ-XCHAT-18** A message opened late still reaches the inbox

## [X live](./xLive.md)

While an account's X Chat watch is open, its one session keeps X's own notification refresher going the way x.com does, writes each count and each new like, retweet, reply, quote, mention or follow to the account's `live.jsonl`, and a hook puts them in front of every Claude session, each with its own place in the file. Rule 115.

- **REQ-XLIVE-01** The watch polls X's badge counts every 120 seconds
- **REQ-XLIVE-02** A rise in unread notifications reads one page of new ones
- **REQ-XLIVE-03** Every count and new event goes into log.db
- **REQ-XLIVE-04** A refused read stops the poll
- **REQ-XLIVE-05** The X live hook puts new events in front of the agent
- **REQ-XLIVE-06** Each Claude session reads from its own cursor
- **REQ-XLIVE-07** A refused read is said to the owner
- **REQ-XLIVE-08** A reply, quote or mention arrives with the thread it answers

## [X notifications](./xNotifications.md)

Who liked, reposted, replied to, quoted or followed an X account, read through the account's one session and kept in `~/.logCli/twitter/<account>/notifications.json`, one row per person per thing they did. X's notifications name only some of the people behind an aggregated notification, so the read also unrolls a post's whole likers and reposters lists into the same rows. Rules 6, 94 and 105.

- **REQ-XNOTIFICATIONS-01** The feed is read new first, then back through the history, and kept
- **REQ-XNOTIFICATIONS-02** A post's likers and reposters are paged through the same session
- **REQ-XNOTIFICATIONS-03** Unrolled people merge into the same rows, once each
- **REQ-XNOTIFICATIONS-04** Each list's place is kept so a stopped read goes on
- **REQ-XNOTIFICATIONS-05** One state machine drives the read and stops on a refusal
- **REQ-XNOTIFICATIONS-06** The command says per post what came from where, and when it stopped early
- **REQ-XNOTIFICATIONS-07** Every kept row reaches people's context, quietly

## [Platform scaffold](./platformScaffold.md)

A new platform is made whole with one command, `log new platform <name>` (MCP `newPlatform`), and one table, `PLATFORM_SITES`, says what each platform is: its account platform value (`accountPlatform`), cookie domain, hosts, home page, whether it needs a proxy and whether it has a browser path. `log inspect`, the account's browser and the AdsPower sync read that table, so a new platform is explored the same way as Facebook. Rules 83 and 84.

- **REQ-PLATFORM-01** One command writes the platform's files
- **REQ-PLATFORM-02** The repo is wired by editing each file through its syntax tree
- **REQ-PLATFORM-03** Every edit is checked to have landed before anything is written
- **REQ-PLATFORM-04** Without --apply it only lists what it would do
- **REQ-PLATFORM-05** Nothing is overwritten
- **REQ-PLATFORM-06** The name is camelCase
- **REQ-PLATFORM-08** The command writes the platform's row in the table
- **REQ-PLATFORM-09** The check refuses a platform half wired
- **REQ-PLATFORM-10** Each platform's row says what it is
- **REQ-PLATFORM-11** Inspect goes only to known platforms' hosts
- **REQ-PLATFORM-12** A no-proxy platform opens with no proxy
- **REQ-PLATFORM-13** The AdsPower sync gives every browser platform's accounts a profile
- **REQ-PLATFORM-14** A new platform is made with its spec and anchors
- **REQ-PLATFORM-15** A new platform is born with the whole outline

## [Platform schemas](./platformSchema.md)

Each platform has one `src/<platform>/schema.yaml` that says what log can do and read there. Log's own tools are account actions: they act as a connected account and need its session cookies. treg's capabilities are public reads: they need no account and are paid from the treg balance. The format is in [docs/platforms/schemaYaml.md](../platforms/schemaYaml.md). Rules 1, 39, 55, 83 and 117.

- **REQ-SCHEMA-01** One schema.yaml per platform
- **REQ-SCHEMA-02** A file the loader doesn't understand is refused whole
- **REQ-SCHEMA-03** Log's own tools are account actions, and their cookies come from the session code
- **REQ-SCHEMA-04** treg's capabilities are public reads
- **REQ-SCHEMA-05** The treg part comes from a treg checkout
- **REQ-SCHEMA-06** The hand-written actions are kept, and a second run changes nothing
- **REQ-SCHEMA-07** One command answers from the files
- **REQ-SCHEMA-08** A check holds the files to the commands
- **REQ-SCHEMA-10** The console shows it on a Platforms screen
- **REQ-SCHEMA-09** A new platform starts with its schema file

## [Conversation search](./search.md)

Finding context in conversations is a search, never reading every thread. `log search "<query>"` (MCP `search`) runs keyword and meaning search together over every conversation log has read, fused into one ranking, with filters for platform, account, person and day. `log search index` reads the conversations and keeps the index in log.db, one row per chunk; `log search bench` times it. Rule 89 (with rule 88 for X Chat, decrypted with the saved PIN).

- **REQ-SEARCH-01** Keyword and meaning search run together and are fused
- **REQ-SEARCH-02** Reciprocal rank fusion scores each hit by its ranks
- **REQ-SEARCH-03** The filters keep only matching chunks
- **REQ-SEARCH-04** The embeddings are local all-MiniLM-L6-v2
- **REQ-SEARCH-05** The index reads every conversation through the platform's engine
- **REQ-SEARCH-06** The index is rows in log.db
- **REQ-SEARCH-07** An update embeds only what changed
- **REQ-SEARCH-08** The bench prints p50, p95 and p99, cold and warm, beside a linear scan
- **REQ-SEARCH-09** Search fuses keyword, meaning and relationship as evidence
- **REQ-SEARCH-10** The relationship retriever votes from the Relate graph
- **REQ-SEARCH-11** Search says when its data is behind

## [Memory](./memory.md)

log's memory holds everything an agent should look up before it guesses: AGENTS.md's rules and sections, the skills, the docs, the Claude memory files, the known page states and the accounts. It lives in the workspace `log.db`, beside the rest of log's private records (rule 134), and is searched there by keyword and meaning at once, on this machine. It needs no server and no setting, so it always works. `log memory sync`, `log memory search`, `log memory remember` and `log memory show` (MCP `memorySync`, `memorySearch`, `memoryRemember`, `memoryShow`); `log kb …` is a hidden alias for one release. Rule 93 (with rule 38 for the pages it leaves out).

- **REQ-MEMORY-01** The articles live in log.db's kbArticles
- **REQ-MEMORY-02** It needs no server, login or setting
- **REQ-MEMORY-03** Search is keyword and meaning at once, fused
- **REQ-MEMORY-04** Sync collects every source
- **REQ-MEMORY-05** Some pages and fields are never collected
- **REQ-MEMORY-06** Sync writes only what changed
- **REQ-MEMORY-07** Chunks are re-indexed from the articles, only what changed
- **REQ-MEMORY-08** Remember saves a note and indexes it at once
- **REQ-MEMORY-09** Show reads one article in full
- **REQ-MEMORY-10** Secrets are scrubbed before anything is written

## [Relate graph](./relateGraph.md)

log keeps a Relate (Neo4j's embedded graph database) projection of log.db: the owner's accounts, the people they meet, the rooms they share, the owner's posts and who engaged them. The hook layer reads it for the people a prompt names and injects their connected context before the agent answers. log.db's events stay the record; the graph is derived from them and can always be thrown away and rebuilt. How it works and why: [Relate graph](../relateGraph.md).

- **REQ-RELATE-01** The graph is built from log.db's typed tables in one read snapshot
- **REQ-RELATE-02** Each build writes a new graph file and only then points at it
- **REQ-RELATE-03** The graph is checked against what log.db derives
- **REQ-RELATE-04** A graph belongs to one log.db
- **REQ-RELATE-05** The hook names only people the prompt names
- **REQ-RELATE-06** The context is what the graph connects, as facts
- **REQ-RELATE-07** The graph is built at install and kept current by its owner
- **REQ-RELATE-08** Agents can read the graph with Cypher
- **REQ-RELATE-09** The hook adds what was said, found by all three retrievers together
- **REQ-RELATE-10** Discord rooms carry their kind, their own name and their server
- **REQ-RELATE-11** Person links are projected, so linked identities share one person
- **REQ-RELATE-12** SAID keeps first and last times, and replies and mentions are edges
- **REQ-RELATE-13** A graph that can't be opened is a coded outcome
- **REQ-RELATE-14** Rings come from every stored event, live and free
- **REQ-RELATE-15** New events are applied to the graph in place, in microbatches
- **REQ-RELATE-16** `log network status` shows the rings live
- **REQ-RELATE-17** The network is per person and per platform
- **REQ-RELATE-18** One long-lived owner per log.db follows log.db's events
- **REQ-RELATE-19** The owner is fenced by its generation, in log.db and in the store
- **REQ-RELATE-20** Readers ask the owner, and fall back to the last file
- **REQ-RELATE-21** A full rebuild runs on a snapshot outside the loop
- **REQ-RELATE-22** Lag is visible
- **REQ-RELATE-23** The relationship machine has each platform's own states and moves
- **REQ-RELATE-24** The network's state cells hold the people in them
- **REQ-RELATE-25** Bots and system accounts are not people
- **REQ-RELATE-26** Counts agree with the person view, and a group chat is its own room

## [People across platforms](./people.md)

One person often has several identities: a Discord account, an X account, an Instagram account. log keeps them apart until the owner says they are one person. From then on, the person card, the Relate graph and the hook treat them as one. Links are events in log.db, never edits, so every link can be explained and undone. Suggestions come from Fellegi-Sunter record linkage, the model Splink implements, over evidence log already stores. There are no model calls and no embeddings. The design and its reasoning: [People across platforms](../proposals/peopleAcrossPlatforms.md).

- **REQ-PEOPLE-01** Links are events, and the tables are derived from them
- **REQ-PEOPLE-02** One identity belongs to at most one person, enforced by the database
- **REQ-PEOPLE-03** A link follows an identity when its id is learned
- **REQ-PEOPLE-04** Suggestions are scored with Fellegi-Sunter record linkage, weights learned by EM
- **REQ-PEOPLE-05** What never becomes a suggestion
- **REQ-PEOPLE-06** One card across every platform of a person
- **REQ-PEOPLE-07** The hook and the graph see a person, not one identity
- **REQ-PEOPLE-08** Vetoes, merge re-checks, accounts together, and SubQ on the review band
- **REQ-PEOPLE-09** The hate list keeps people the owner won't deal with out of his lists

## [Person facts](./personFacts.md)

log keeps lasting facts about the people the owner talks to: their job, where they work, what they are building, where they live, what they are into, how they know the owner, what the owner promised them, what they promised, money or favours owed either way, and deals: an amount of money named in a message, which way it goes and where it stands. Without them every draft re-reads raw chats, and a reply can repeat a promise the owner already made to the same person. Each fact is an event in log.db with the exact message it came from, projected into the Relate graph in the shape of Relate's own agent memory, and checked by the voice gate before a draft goes out.

- **REQ-FACTS-01** A fact is an event with its source, and the table is derived from it
- **REQ-FACTS-02** A correction supersedes, it never edits
- **REQ-FACTS-03** A fact follows the identity onto the person
- **REQ-FACTS-04** Two tiers over new lines only
- **REQ-FACTS-05** Promises the owner made are checked before a draft goes out
- **REQ-FACTS-06** Projected into Relate's agent-memory model, recalled with evidence

## [Profile describer](./personDescribe.md)

log can label the people in your network from their bios: who runs a software product, who runs an agency, who is learning, or whatever kinds of people *you* are looking for. Different owners look for different people, so the labels are not in the code: they live in `describer.yaml` in the log home, written in plain words, and changing them takes effect on the next run. Everything runs on your own CPU with two small local models and nothing is sent anywhere. Every saved label carries the words from the bio that show it, copied word for word.


## [Local accounts](./localAccounts.md)

Accounts live in a local file, on every platform, so log runs everything locally; log no longer uses Twenty. `log localAccount add|list|login` (MCP `localAccountAdd`, `localAccountList`; `login` is terminal-only) fills and reads the file. Listings, groups and conversations (the deferred Marketplace agency objects) were kept only in Twenty and are retired until rebuilt on log.db (#339). Rule 97, which narrows rule 13 for accounts only.

- **REQ-LOCAL-01** Accounts live in one local file
- **REQ-LOCAL-03** Add makes an account
- **REQ-LOCAL-04** List shows the local accounts
- **REQ-LOCAL-10** Login saves an account's email and password from masked prompts
- **REQ-LOCAL-05** Every command reads accounts from the file
- **REQ-LOCAL-07** A session a run saves goes back to the file
- **REQ-LOCAL-08** Everything else is retired
- **REQ-LOCAL-09** The tool names the rule it falls under

## [Memelord extension](./memelord.md)

log's first extension: Memelord's meme templates, clips and stickers, searched for the moment in a chat and sent in context. Only its four free discovery tools are reachable, so nothing costs money. Rules 41, 94 and 119.

- **REQ-MEME-01** Only the four free discovery tools are reachable
- **REQ-MEME-02** Every call is a GET with the key as a bearer token
- **REQ-MEME-03** No key means no call
- **REQ-MEME-04** Memelord's own refusal is passed on
- **REQ-MEME-05** Each template comes back with its media url
- **REQ-MEME-06** Values are camelCase in log and converted at the boundary
- **REQ-MEME-07** A bad limit is refused before any call
- **REQ-MEME-08** The image tools are listed, never run
- **REQ-MEME-09** The taste index is read from the pictures he sent
- **REQ-MEME-10** Search ranks by his taste and says it first

## [Voice notes](./voiceNotes.md)

Every voice note on X, Discord, Slack, Instagram and Telegram, sent to the owner or by him, is transcribed with AssemblyAI by the one background describer and written into its message in log.db, so search, the voice gate and SubQ see what was said. Rules 26, 41, 88, 89, 94, 105, 106 and 126.

- **REQ-TRANSCRIBE-01** Upload, ask, poll until done
- **REQ-TRANSCRIBE-02** No key means no call
- **REQ-TRANSCRIBE-03** AssemblyAI's failure is passed on
- **REQ-TRANSCRIBE-04** A file is transcribed once
- **REQ-TRANSCRIBE-05** The marker becomes what was said
- **REQ-TRANSCRIBE-06** A fresh read never loses a transcript
- **REQ-TRANSCRIBE-07** Discord keeps its attachments
- **REQ-TRANSCRIBE-08** X voice notes come through the account's one session
- **REQ-TRANSCRIBE-09** Discord voice notes come from Discord's sound search
- **REQ-TRANSCRIBE-10** A refusal stops it
- **REQ-TRANSCRIBE-11** Reads and the inbox transcribe as they go
- **REQ-TRANSCRIBE-12** Audio is detected once, for every platform
- **REQ-TRANSCRIBE-13** A new platform keeps its attachments from the start
- **REQ-TRANSCRIBE-14** Every message still showing a marker is the queue
- **REQ-TRANSCRIBE-15** The words go into the message, and search reads the chat again
- **REQ-TRANSCRIBE-16** A failed note has a name and a limit
- **REQ-TRANSCRIBE-17** Older notes are never paid for without a yes
- **REQ-TRANSCRIBE-18** A stopped or stuck queue says so
- **REQ-TRANSCRIBE-19** Every live watch keeps the audio

## [Media described](./mediaDescriber.md)

Every image, meme, gif and video sent or received becomes text any model can read, kept in log.db with a small preview, before anyone replies, and anything not described yet is shown as such. No media file is kept: the engine's downloaded copy is deleted once its preview and text are in log.db. Rules 126, 131, 137, 138 and 169.

- **REQ-MEDIA-01** One describer per machine, the model loaded once
- **REQ-MEDIA-02** It beats, and stops loudly past its memory ceiling
- **REQ-MEDIA-03** Each description is labelled and embedded, with a fallback
- **REQ-MEDIA-09** A small record of every item stays in log.db
- **REQ-MEDIA-10** A video is told scene by scene, with what was said
- **REQ-MEDIA-11** No media file is kept, and the overflow is described later
- **REQ-MEDIA-12** A model that can see gets the picture through MCP
- **REQ-MEDIA-04** Every attachment a watch receives is queued, bounded
- **REQ-MEDIA-05** The context shows the description, or that there is none yet
- **REQ-MEDIA-06** The engines keep a local copy of every image and video sent
- **REQ-MEDIA-07** A Discord read shows every image with where it was saved
- **REQ-MEDIA-08** A file someone sends is saved only when it is safe to read, and never run

## [Reactions](./reactions.md)

The account reacts to a message with an emoji on X, Discord, Slack and Instagram through each platform's own engine and its one session, never the browser, as a write like any send. Rule 140.

- **REQ-REACT-01** One react command per chat platform, a dry run unless --live
- **REQ-REACT-02** The chat is claimed first and released after
- **REQ-REACT-03** Each engine calls the platform's own reaction call, as a write
- **REQ-REACT-04** An emoji or its name works on every platform

## [X lists](./xLists.md)

An X account's own lists, shown, made and added to through its one session on vendor/twikit. Rule 141.

- **REQ-XLISTS-01** Lists are read, made once and added to through the engine
- **REQ-XLISTS-02** Only the account's own lists are read, past X's suggestions

## [Voice clone and voice notes](./voiceClone.md)

the owner's voice is cloned once per voice provider from the voice notes he sent himself, and a voice note in that voice goes out only when he asks for one, as the platform's own voice note, made from text. The voice layer is provider-agnostic: Inworld and Fish Audio are providers behind one interface. Every voice note is shaped like his own voice notes and listened back before it goes. Rules 142 to 151.


## [Provider balances](./balance.md)

Every paid provider log calls, with what is left, so a failing voice note, gate or search is seen as money and not a bug. Reading a balance spends nothing, and topping up is the owner's. Rules 41, 73, 94 and 164.

- **REQ-BALANCE-01** One command shows every paid provider
- **REQ-BALANCE-02** A balance API is read where the provider has one
- **REQ-BALANCE-03** Without a balance API, the last real answer decides
- **REQ-BALANCE-04** Each paid call's answer is kept
- **REQ-BALANCE-05** Out of credit is said in the failure itself

## [MCP reload](./mcpReload.md)

The log MCP server picks up new code without restarting Claude Code: a reload proxy that never exits owns the client's pipe and swaps the real server underneath it when it's safe. Rule 167.

- **REQ-RELOAD-01** logMcp is a proxy that never exits, with the server as its child
- **REQ-RELOAD-02** A reload waits until nothing is running, then replays initialize
- **REQ-RELOAD-03** A crash or a failed start never leaves the client hanging
- **REQ-RELOAD-04** Its state is recorded and the hook reads it
- **REQ-RELOAD-05** A call the client cancels is caught, finished and kept
- **REQ-RELOAD-06** An open session follows the installed log to another folder
- **REQ-RELOAD-07** Setup points every app at the installed log

## [Call timing](./callTiming.md)

Every call is timed, never guessed: one timing layer across Bun and Python gives each call an id, stores every stage inside it in log.db, and reports p50, p95 and p99 per tool and per stage. Rule 165.

- **REQ-TIMING-01** Every call has an id and its stages are spans
- **REQ-TIMING-02** The trace crosses into Python and back as one tree
- **REQ-TIMING-03** The guards and the voice gate are timed stage by stage
- **REQ-TIMING-04** Timings are stored and reported, never lost to a failure
- **REQ-TIMING-05** Whole agent turns are timed and split into tool and agent time
- **REQ-TIMING-06** Landed to pushed is measured per platform, and watch sessions are listed apart
- **REQ-TIMING-07** A watcher's reads have deadlines and spend requests only where something changed

## [treg](./treg.md)

treg's catalog reached from log as an extension: endpoints found by the job, read, and called with the key held server-side, with nothing priced run unless the owner approved the spend. Rule 166.

- **REQ-TREG-01** Search, get and call run the treg CLI, never a shell
- **REQ-TREG-02** Nothing priced runs unless the owner approved the spend
- **REQ-TREG-03** A call's answer comes back trimmed

## [Governor counts](./governor.md)

Every platform account's governor counts what it sent today (requests, writes, this hour's requests) and refuses once the day is spent. Its count is read with one command and put back to 0 with another, only when the owner says so, and every reset is checked and kept in log.db. Rules 73, 94 and 168.

- **REQ-GOVERNOR-01** One command shows every account's count
- **REQ-GOVERNOR-02** A reset puts the count back to 0 and proves it held
- **REQ-GOVERNOR-03** Every reset is a row in log.db
- **REQ-GOVERNOR-04** A cooldown after a block is kept

## [Hand-rolled one-offs into tools](./handRolled.md)

When an agent hand-rolls a data read or action (a scratch script or raw query against log.db, a curl to a platform or a link, a one-off `python -c` or `bun -e`), log labels it, counts it and advises turning it into a real command and MCP tool, without blocking and without asking the owner; `log tool scaffold` then writes that tool through the syntax tree. Rules 83 and 163.

- **REQ-HANDROLLED-01** Every host's call is normalised before it is classified
- **REQ-HANDROLLED-02** The label is readsData or actsOnData with the data it touched
- **REQ-HANDROLLED-03** Each hit is counted in log.db
- **REQ-HANDROLLED-04** The hook advises on every host and never blocks
- **REQ-HANDROLLED-05** log tool scaffold writes the tool through the syntax tree

## [Updates](./updates.md)

log knows its own version, hears about a newer release at most once a day without slowing a command, tells the CLI, the agent and the console, and updates only after the owner's yes, then resumes what was running. docs/updates.md explains it for people.

- **REQ-UPDATE-01** The version and the install are known
- **REQ-UPDATE-02** The newest release is checked at most once a day, never in front of a command
- **REQ-UPDATE-03** The CLI, the agent and the console are told; the agent once per session
- **REQ-UPDATE-04** An update asks first, refuses while busy, rolls back and resumes
- **REQ-UPDATE-05** Every harness is refreshed, and every harness's agent is told
- **REQ-UPDATE-06** Every local model is pinned to one revision, and log models says whether it is here
- **REQ-UPDATE-07** Install and update run one after-install routine, at one release
- **REQ-UPDATE-08** The README lists every release in order, with its models
- **REQ-UPDATE-09** Every merge to main that passed CI is a nightly, and an install picks its track

## [The desktop app](./desktop.md)

log's notification cards in a corner of the screen, in an installed app for Windows and macOS (Tauri 2, `src/desktop/app`). The app is a see-through window and nothing else: what it shows, what it plays and which chats stay quiet are log's own code (`src/desktop/cards`), run from the log on that computer, so the cards are the map's cards and nothing leaves the machine. Rules 6, 47, 55, 63, 154, 172 and 179.

- **REQ-DESKTOP-01** The app starts log's own host and stops with it
- **REQ-DESKTOP-02** The page is served to the app alone
- **REQ-DESKTOP-03** The window never gets in the way
- **REQ-DESKTOP-04** New messages and engagement land as cards
- **REQ-DESKTOP-05** Cards stack, float and make a sound
- **REQ-DESKTOP-06** A person looks the same on every card
- **REQ-DESKTOP-09** A sent picture shows on every card
- **REQ-DESKTOP-10** A press opens the app itself, on that chat
- **REQ-DESKTOP-11** What is loading shimmers
- **REQ-DESKTOP-07** The pill holds the settings
- **REQ-DESKTOP-08** Everything is a log command

## [What a message holds](./messageContent.md)

One schema says what a message can hold on every platform. Every card draws from it: the map's, the ones in an AI chat and the desktop app's.


## [SDK](./sdk.md)

Code can call log through `src/sdk`. Each log tool is one typed method, written from log's own tool list, and every call goes through log's MCP server. The design and what comes next are in [the plan](../../plans/sdk/logSdk.md). Rules 1, 8, 55, 94, 105 and 163.

- **REQ-SDK-01** One method for each tool, written from the tool list
- **REQ-SDK-02** Names follow the command
- **REQ-SDK-03** Inputs are typed, and a live one needs its confirmation
- **REQ-SDK-04** Every call goes through log's MCP server
- **REQ-SDK-05** A refusal and a lost answer are different errors, and neither is tried again
- **REQ-SDK-06** A long run is followed to its end
- **REQ-SDK-08** What a method does is decided in one file, and proven
- **REQ-SDK-07** Every SocialAPI operation is accounted for

## [First-class platforms](./firstClass.md)

X is the platform log does everything for. Every other platform is measured against it, and whatever it lacks is written down with what the owner notices because of it, so a half-built platform is never mistaken for a quiet one. Rules 83, 117 and 123.

- **REQ-FIRSTCLASS-01** Each piece is read from the code, not claimed
- **REQ-FIRSTCLASS-02** A missing piece is listed with its reason, and a built one is taken off
- **REQ-FIRSTCLASS-03** The list and its symptoms are one generated page
- **REQ-FIRSTCLASS-04** Every session starts knowing which platforms are silent
- **REQ-FIRSTCLASS-05** A live platform can't borrow another's words
- **REQ-FIRSTCLASS-06** A platform with no push connection gets its watch from shared parts

## [Fiverr](./fiverr.md)

What `log new platform fiverr` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

- **REQ-FIVERR-01** The account is found on its own platform's row and gated
- **REQ-FIVERR-02** The engine runs the account through the shared platform kit
- **REQ-FIVERR-03** Fiverr's own answer is what gets recorded
- **REQ-FIVERR-04** The platform is wired into the CLI and the direct-API routes

## [Gmail](./gmail.md)

What `log new platform gmail` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

- **REQ-GMAIL-01** The account is found on its own platform's row and gated
- **REQ-GMAIL-02** The engine runs the account through the shared platform kit
- **REQ-GMAIL-03** Gmail's own answer is what gets recorded
- **REQ-GMAIL-05** Reading leaves Gmail as it was
- **REQ-GMAIL-06** Nothing goes out without a yes
- **REQ-GMAIL-07** New email reaches the owner live
- **REQ-GMAIL-08** A gap is caught up from the saved position
- **REQ-GMAIL-09** A conversation read once is answered from log.db
- **REQ-GMAIL-04** The platform is wired into the CLI and the direct-API routes

## [Instagram](./instagram.md)

What `log new platform instagram` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

- **REQ-INSTAGRAM-01** The account is found on its own platform's row and gated
- **REQ-INSTAGRAM-02** The engine runs the account through the shared platform kit
- **REQ-INSTAGRAM-03** Instagram's own answer is what gets recorded
- **REQ-INSTAGRAM-05** The session is checked through the vendored instagrapi over curl_cffi
- **REQ-INSTAGRAM-06** DMs are read through instagrapi, sending nothing and marking nothing seen
- **REQ-INSTAGRAM-07** Sending goes through instagrapi, a dry run unless --live
- **REQ-INSTAGRAM-08** New DMs are pushed by Instagram's realtime connection to the inbox hook
- **REQ-INSTAGRAM-09** One continuous session per account, never a cold start per call
- **REQ-INSTAGRAM-10** A video is posted as a Reel through instagrapi, a dry run unless --live
- **REQ-INSTAGRAM-04** The platform is wired into the CLI and the direct-API routes

## [Marketplace copy versions](./marketplaceCopy.md)

An ad that goes out on more than one listing in a city says the same thing several ways: it carries copy versions (`agencyListings.copyVersions`, title and description pairs written by `skills/listingCopy`), and each copy takes the version least like what is already live in its city. Rule 71.

- **REQ-LISTING-10** Enough versions for the city, never fewer than 3
- **REQ-LISTING-11** Every two titles differ by at least half their words
- **REQ-LISTING-12** Each version keeps the checkable copy rules
- **REQ-LISTING-13** Each copy takes the version least like what is live in its city
- **REQ-LISTING-14** A replacement skips the lost copy's version
- **REQ-LISTING-15** Lint, create and fill refuse a version that breaks a rule

## [Marketplace location](./marketplaceLocation.md)

Where a Marketplace listing is and where an account sells from is typed as a place Facebook cannot mistake: "City, State" with the state written out ("Bethlehem, Pennsylvania") or "City, Country" ("Galway, Ireland"), never abbreviated, never a zip. A check refuses anything else before any action, and the suggestion picked is the one Facebook's own answer names as the place typed. Rules 68 and 72 (rule 72 repeats and widens rule 68's location part).

- **REQ-LISTING-01** An abbreviated place is refused with locationAbbreviated
- **REQ-LISTING-02** The Python sessions run the same check
- **REQ-LISTING-03** A US state code is written out
- **REQ-LISTING-04** A written-out state counts as the US
- **REQ-LISTING-05** A listing's locationQuery is checked
- **REQ-LISTING-06** log inspect do setLocation is checked
- **REQ-LISTING-07** A flow's location is checked before it runs
- **REQ-LISTING-08** The host sets the location from a written-out place, never a zip
- **REQ-LISTING-09** The suggestion is the one Facebook's answer names as the place typed

## [Marketplace publish and check](./marketplacePublish.md)

log-cli is read-only on Facebook except where the owner asked for an action. Posting a listing is one he asked for: `log facebook publish` posts one listing through the publish machine, a dry run unless `--live`, with nothing retried once Publish is clicked. Once a listing is live, the account is checked on a schedule in the browser the host holds (`log facebook check` runs it once), reading Facebook's own answers and clicking nothing. Rules 8, 10 and 69.

- **REQ-LISTING-16** Publish is a dry run unless --live
- **REQ-LISTING-17** Nothing is retried once Publish is clicked
- **REQ-LISTING-18** Captchas go to CaptchaKraken first, then 2Captcha
- **REQ-LISTING-19** A live publish stops at the account's daily cap
- **REQ-LISTING-20** The check reads three pages and clicks nothing
- **REQ-LISTING-21** Anything but full access is the account's suspended issue
- **REQ-LISTING-22** Each listing's state on Selling goes into its stored row
- **REQ-LISTING-23** Seller chats are counted and kept as sent

## [Who each person is and where they are](./pipeline.md)

Every chat in the owner's inbox carries two fields: `who` the person is to the owner and, only for a lead or a client, `where` they are in the sales cycle. A small model on the CPU fills both on every new message, the owner's own labels always win and train it, and SubQ labels the rest once. Nothing here sends a message on any platform. The design and the measured CPU stack: [the pipeline proposal](../decisions/pipeline/proposal.md); how to use it: [Pipeline labels](../pipelineLabels.md).

- **REQ-PIPELINE-01** Two owner-editable lists, and no sales stage for a bot, friend, partner or community
- **REQ-PIPELINE-02** Old labels still read the same
- **REQ-PIPELINE-03** Day one is nearest-prototype on the shipped MiniLM, with the counting signals and a bot detector as features
- **REQ-PIPELINE-04** A trained head, applied on the CPU, wins once it exists
- **REQ-PIPELINE-05** Stored per chat on every new message, cached by the last message
- **REQ-PIPELINE-06** The owner labels what log is least sure of
- **REQ-PIPELINE-07** SubQ labels every chat once, as a dry run until applied
- **REQ-PIPELINE-08** Whether people answer what log sent, against the owner's own sends, matched by person and stage
- **REQ-PIPELINE-09** Unsure chats go to SubQ off the push path, within a daily cap, and the head retrains itself
- **REQ-PIPELINE-10** A bot needs the bot signal and the teacher, and never a two-way human conversation

## [Slack](./slack.md)

What `log new platform slack` made, and what the platform's code must keep doing as it grows. Rules 83, 117, 123, 124 and 125.

- **REQ-SLACK-01** The account is found on its own platform's row and gated
- **REQ-SLACK-02** The engine runs the account through the shared platform kit
- **REQ-SLACK-03** Slack's own answer is what gets recorded
- **REQ-SLACK-04** The platform is wired into the CLI and the direct-API routes
- **REQ-SLACK-05** Slack is reached only through one curl_cffi session that impersonates Chrome

## [Storage](./storage.md)

How log keeps what it reads and does: one SQLite database, `~/.logCli/log.db`, with every message entering as an event and the typed tables built from those events. The order of work and the reasons, from Designing Data-Intensive Applications, are in `docs/storageAgainstTheBook.md`. Issues #96 and #97.

- **REQ-STORAGE-01** Every time is stored as integer milliseconds, normalised once
- **REQ-STORAGE-02** One stable key per message
- **REQ-STORAGE-03** Old rows are filled in batches that resume
- **REQ-STORAGE-04** Every typed row comes from an event
- **REQ-STORAGE-05** Nothing a replay needs is cut or looked up again
- **REQ-STORAGE-06** The typed tables can be rebuilt and verified from the events
- **REQ-STORAGE-07** People and accounts have stable ids, and names live in one place
- **REQ-STORAGE-18** Profile fields the engines already return are kept once, per person, and rebuilt from events
- **REQ-STORAGE-08** A replaced owner's writes are refused by the database, not by its own good behaviour
- **REQ-STORAGE-09** A gap is never closed over a newer drop
- **REQ-STORAGE-10** Each part of a send is fenced by its claim
- **REQ-STORAGE-11** Bulk work is short and resumable, and old and new code share the file
- **REQ-STORAGE-19** A create-only migration another branch skipped is repaired, never re-run blind
- **REQ-STORAGE-12** The X queues live in log.db
- **REQ-STORAGE-13** The MCP jobs live in log.db
- **REQ-STORAGE-14** Transcripts live in log.db
- **REQ-STORAGE-15** The small logs are records, and hook timings are spans
- **REQ-STORAGE-16** Nothing new writes shared state outside log.db
- **REQ-STORAGE-17** The small shared state is keyed rows in log.db
- **REQ-STORAGE-20** The engines' own stores are rows in log.db
- **REQ-STORAGE-21** A chat's kind and name come from the best source that knows them
- **REQ-STORAGE-22** A chat with more than two members is a group
- **REQ-STORAGE-23** A write to a database LOG_DB points at says so

## [Telegram](./telegram.md)

What `log new platform telegram` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

- **REQ-TELEGRAM-01** The account is found on its own platform's row and gated
- **REQ-TELEGRAM-02** The engine runs the account through the shared platform kit
- **REQ-TELEGRAM-03** Telegram's own answer is what gets recorded
- **REQ-TELEGRAM-04** The platform is wired into the CLI and the direct-API routes
- **REQ-TELEGRAM-05** Signing in is a live, approved step
- **REQ-TELEGRAM-06** The account's own saved web session can be imported, and is checked by connecting
- **REQ-TELEGRAM-07** The engine speaks Telegram Web A's schema
- **REQ-TELEGRAM-08** Chats and reading a chat send nothing
- **REQ-TELEGRAM-09** Leaving a group is live, approved and confirmed by Telegram
- **REQ-TELEGRAM-10** Every Web A method is mapped and callable through the governor
- **REQ-TELEGRAM-11** One live watcher per account, with catch-up
- **REQ-TELEGRAM-12** Telegram's messages are catalogued and land in the shared tables
- **REQ-TELEGRAM-13** DMs and mentions reach the inbox; the owner's @log reaches a session
- **REQ-TELEGRAM-14** Sending goes through the claim, the governor and the voice gate
- **REQ-TELEGRAM-15** Reading answers from log.db when the watcher is live
- **REQ-TELEGRAM-16** A sent picture is drawn live and never saved

## [TikTok](./tiktok.md)

TikTok account sessions and recorded browser video search. Rules 83, 117 and 123.

- **REQ-TIKTOK-07** Full video exports preserve the bundled upstream scraper schema
- **REQ-TIKTOK-05** Text and hashtag searches use the existing account browser
- **REQ-TIKTOK-06** Search results preserve source identifiers and collection limits
- **REQ-TIKTOK-01** The account is found on its own platform's row and gated
- **REQ-TIKTOK-02** The engine runs the account through the shared platform kit
- **REQ-TIKTOK-03** TikTok's own answer is what gets recorded
- **REQ-TIKTOK-04** The platform is wired into the CLI and the direct-API routes

## [YouTube](./youtube.md)

What `log new platform youtube` made, and what the platform's code must keep doing as it grows. Rules 83, 117 and 123.

- **REQ-YOUTUBE-01** The account is found on its own platform's row and gated
- **REQ-YOUTUBE-02** The engine runs the account through the shared platform kit
- **REQ-YOUTUBE-03** YouTube's own answer is what gets recorded
- **REQ-YOUTUBE-04** The platform is wired into the CLI and the direct-API routes
