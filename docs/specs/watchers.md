---
title: "Account watchers"
---

# Account watchers

Each signed-in account on a platform with a push channel has one watcher: one process that owns the account's socket, writes what it hears to log.db and relays it to every subscriber (rule 105). Its lifecycle is one XState machine with the same states on every platform; each platform supplies only how it connects and how its events read. Any harness starts the watchers through one command, and reads what they heard through one reader. Slice 10 of [platformNeutralSurfaces.md](../proposals/platformNeutralSurfaces.md). Rules 6, 105 and 123.

## The machine

### REQ-WATCH-01: One machine per account watcher

`accountWatcherMachine` (`src/platformKit/watcher/machine.ts`) is built with `setup()`, named guards (`claimRefused`, `endedAs`, `behind`) and named actions, and every invoke is a promise actor with `onError`. It starts in `starting`, where the `claim` actor takes the account's `owners` row (`claimWatcher`); a claim held by a live process ends in `busy` with the holder's pid, so a second watcher is refused by a state and connects nothing. A won claim goes to `running`, which invokes the platform's `connect` actor for the life of the socket and holds `catchingUp` (the `catchUp` actor, then `live` whether it caught up or not, the gap staying open for the next try), `live` and `reconnecting`. `dropped` moves to `reconnecting`; `opened` moves to `catchingUp`, and so does anything heard while reconnecting; `recheck` catches up again only when `behind` says the account has a gap the platform didn't refuse. When the socket ends, `releasing` invokes `release`, then the machine ends in `stopped`, `signInNeeded`, `coolingDown` or `failed`. `startAccountWatcher` (`src/platformKit/watcher/client.ts`) runs it and returns `send`, the current state and its end. The states are `WATCHER_STATES` (`src/platformKit/watcher/types.ts`).

Checked by: code and SubQ

### REQ-WATCH-02: How a watch ended decides its end state

`watchEndOf` reads the engine's answer: ok is `stopped`; a session the platform no longer accepts (`SIGN_IN_CODES`: `sessionDead`, `noPlatformSession`, `noSession`, `sessionMismatch`) is `signInNeeded`, the state `sessionsCheck` reports for it; a rate limit or the governor (`COOLING_CODES`) is `coolingDown`; any other refusal is `failed` with its code. A session host closes itself for new code (REQ-WATCH-09), which ends its watch with no answer (`NO_ANSWER_CODES`): when the watcher started on older code (`runsOldCode`), `endAfterCodeChange` records that as `stopped` (`codeChanged`), so the next pass starts it at once instead of waiting 15 minutes. A `connect` that throws is released, then `failed` with the error; a `release` that throws ends `failed` too, so the machine never stays running. A claim that throws is `failed` with nothing released.

Checked by: code and SubQ

### REQ-WATCH-03: The watch commands run through it

`ownOrAttach` (`src/inbox/relay/client.ts`) is where all four watches (`twitter chat watch`, `discord watch`, `slack watch`, `instagram watch`) meet, and it runs the machine: `claim` is `claimWatcher`, `connect` opens the relay and runs the platform's own watch, `catchUp` is the account's catch-up run as the owner, `release` waits for the catch-up, closes the relay, releases the claim and records the end, and `behind` is `needsCatchUp`. Every pushed event is decoded by `socketEventOf` (or a platform's own `decode`) into `dropped`, `opened` or `heard`; a drop still opens a `socketDropped` gap. The relay writes the machine's state into the account's `owners` row as it changes (`status`, read by `relayJoined`), in place of the old `connecting` and `streaming`. A machine that ends `busy` attaches to the owner's relay, or is refused when it is an inbox watch, as before.

Checked by: code and SubQ

### REQ-WATCH-04: The state is kept in log.db and reconciled

While a watcher runs, its state is its `owners` row's `status`. When it ends, `recordWatcherEnd` writes the end state and code as a `watcherEnd` state row. `watcherRows` reads both: a running row shows its machine state (an old `connecting` reads `starting`, `streaming` reads `live`, through `watcherStateOf`), an ended one its recorded end. `reconcileWatchers` marks a row whose process is gone `stopped`, recorded `watcherGone`, as the session check does for a check whose process died. A process counts as gone when its pid now belongs to another program: the pid's start time is compared with the one the row kept. A process that still runs but whose heartbeat is more than `STALE_MS` away from now, in the past or, after the clock was set back, in the future, reads `failed` with `heartbeatStale`, never `live`.

Checked by: code and SubQ

## Starting and reading

### REQ-WATCH-05: One start, called by every harness

`superviseWatchers` (`src/platformKit/watcher/client.ts`) runs, for each platform in `WATCH_COMMANDS`, `replaceHungOwners`, `stopStaleWatchers` and then `ensureLiveWatchers` over the signed-in accounts, leaving out one cooling down and one the owner held, and starts each with `startWatcher`, which runs that platform's watch command from the table with `--inbox` as a detached process. Several sessions run this at once, so each takes the platform's turn first (`takeWatcherTurn`, one row in log.db's `state`, given back when the check ends and free again after 30 seconds if its holder died). Whoever finds the turn taken leaves that platform to the other, and `log watchers start` for a named platform or account waits up to 10 seconds for it. `superviseLocalWatchers` (`src/platformKit/watcher/helpers/supervise.ts`) is it with this workspace's accounts. The callers are the Claude Code and Codex inbox hook (`inboxAnswer`, `scripts/hooks/inbox.ts`), `log watchers start` (`watchersStart`), every MCP server through `keepWatchers` (REQ-WATCH-08), and `log runtime connect`, which calls `watchersStart` when it connects and every `WATCHERS_EVERY_MS` while connected, so a harness with no hooks gets the same watchers.

Checked by: code and SubQ

### REQ-WATCH-08: A watcher that dies comes back

Every full MCP server runs `keepWatchers` (`src/platformKit/watcher/helpers/keep.ts`) when it starts and every `KEEP_EVERY_MS`: it runs the one start (REQ-WATCH-05), the media describer's and the graph owner's. One server takes each pass, by a lease in log.db (`watcherKeeper`); a worktree's server and one with `LOG_INBOX_POLL=off` keep nothing. A platform whose start throws is reported and the others go on. A watcher that ended `failed` waits `FAILED_RESTART_MS` before the next try, and one that ended `signInNeeded` or `coolingDown` waits for a newer session check, so a refusal is never retried in a loop. Every start waits like that, the hooks' and `log runtime connect`'s too, except `log watchers start` with a platform or an account named.

The pid in `watch.pid` or in the `owners` row blocks a start only while it is still the watcher's own process. `claimWatcher` takes over a stale row whose pid was reused, and a new watcher given the dead one's own pid opens a gap like any other. `ensureLiveWatchers` replaces a started process that never claimed its account within `START_GRACE_MS`. `replaceHungOwners` replaces an owner whose heartbeat is stale on two readings at least `STALE_CONFIRM_MS` apart: it kills first and marks the row `stopped` after, and only if the heartbeat hasn't moved. A first reading older than `STALE_FORGET_MS`, as after the computer slept, is made again.

Nothing is stopped on a guess. Before `replaceHungOwners`, `ensureLiveWatchers` or `stopStaleWatchers` kills a pid, it reads that pid's start time and matches it to the watcher it is taken for. If the start time can't be read, it does nothing on that pass. A process the system won't let log touch isn't log's. If a hung owner survives the kill, its row stays, no second watcher starts and `hungOwnerSurvived` is raised once. A watcher checks at every message it saves and every `RECHECK_GAP_MS` that it still holds its account. One that lost it raises `ownerFenced`, writes no more events and, when it is a detached one, exits.

The ownership rules (one owner, its row is its own, a dead one comes back, only the watcher itself is ever stopped) are modelled in TLA+ in `src/inbox/watch/watcherOwnerModel`, with a replay (`crosscheck/replay.ts`) that runs the real functions and checks each step against the model. `mutants/` holds broken versions that must fail. The model leaves out the clock being set back and sleep, which tests cover. A pass covers the configurations' small numbers of processes, pids and faults, and the traces replayed, not every possible run. While no MCP server and no hook runs, nothing starts a watcher: the gap is filled at the next start.

Checked by: code and SubQ

### REQ-WATCH-09: A live watcher restarts only for new code that has settled

`runsOldCode` (`src/inbox/watch/client.ts`) decides whether a watcher is out of date. It reads the content of the code that platform's watcher runs (`WATCHER_CODE`, without tests), so a test, a save that changes nothing or another platform's engine restarts nothing. New code counts once no file has been saved for `CODE_SETTLE_MS` (10 minutes), so a run of edits is at most one restart. A watcher that started in the middle of an edit that was later undone is restarted too, after the same wait; one that started between two edits is left alone. `log watchers start` with a platform or an account named doesn't wait. What was last seen is kept as the `watcherCode` state row, one per platform.

The X and Instagram session hosts follow the same rule for their Python (`CodeWatch`, `python/platformKit/codeWatch.py`): a host with a live watch waits until the code has settled, one with none closes at once, and a watch that starts on a host with old code makes it close, so the next start has the new code.

The rule is modelled in TLA+ in `src/inbox/watch/codeChangeModel`: a watcher is never restarted while its code is being changed, it ends up on the last code, no save means no restart, and a watcher that started between two edits isn't restarted for them. The model covers the TypeScript rule for small numbers of saves and starts. The Python host and the clock being set back are covered by tests.

Checked by: code and SubQ

### REQ-WATCH-10: A gap is announced only when it lasts

Every gap is a row in `gaps`. It is announced (`announceGap`, a `gapOpened` alert, once per gap) only when it is still open `GAP_ANNOUNCE_MS` (2 minutes) after it opened, which `announceLateGaps` checks each time a reader takes its alerts, or at once when nothing had been watching for longer than that. `gapText` gives a dropped connection's own time, `openedAt`, apart from the last event before it, `fromAt`. Catch-up still reads from `fromAt`, because messages may be missing from there. A process that reads no inbox, such as the media describer, opens no gap, and one left open for it is closed at its next start.

Checked by: code and SubQ

### REQ-WATCH-06: log watchers status, start and stop

`log watchers status|start|stop [--platform] [--account]` (`src/cli/watchers/index.ts`; tools `watchersStatus`, `watchersStart`, `watchersStop`) is one shared command. `status` lists each watcher's state, pid, start, heartbeat and end code, and a signed-in account with no watcher yet as `stopped` (`watcherNeverStarted`). `start` lifts the owner's hold on the accounts it names and runs the one start. `stop` needs a platform or an account, kills each named running watcher (never this process's own watch, which ends after its seconds), releases its claim, records `stoppedByOwner` and holds the accounts (`watcherHold` state rows) so no start makes them again until `start` names them. A platform with no push watcher answers `capabilityMissing`, an account not signed in on one answers `accountNotFound`.

Checked by: code and SubQ

### REQ-WATCH-07: One reader for what was heard

`readPending(reader)` (`src/inbox/pending/client.ts`) is the one delivery: the reader's alerts (first; `ONE PROCESS PER ACCOUNT` stands above them only when a second watcher was refused), then the messages since its cursor with their voice-note text, each platform's steps (`inboxContext`) and the chat claims (`claimContext`). The inbox hook calls it with the hook's session as the reader and puts the text into context; `log inbox pending --reader <name>` (`inboxPending`) returns the same text, and the messages and alerts as JSON, to a harness that reads it as a tool. A new reader starts from now; each read moves only its own cursor.

Checked by: code and SubQ
