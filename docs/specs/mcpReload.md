---
title: "MCP reload"
---

# MCP reload

The log MCP server picks up new code without restarting Claude Code: a reload proxy that never exits owns the client's pipe and swaps the real server underneath it when it's safe. Rule 167.

### REQ-RELOAD-01: logMcp is a proxy that never exits, with the server as its child

`bin/logMcp.ts` runs `runReloadProxy` (`src/mcp/reload/client.ts`) unless it's given `--child` or `--http`, or `LOG_MCP_RELOAD=off`. The proxy spawns `bin/logMcp.ts --child` with Bun and passes every newline-delimited JSON-RPC line both ways. It keeps the client's `initialize` request, or notes that the client speaks the newer protocol, which has none (`isModernMessage`). It tracks each request it forwards until the child answers it. It exits only when the client closes its stdin.

Checked by: code and SubQ

### REQ-RELOAD-02: A reload waits until nothing is running, then replays initialize

`ReloadProxy.reloadDue` is true only when the code stamp is newer than the child's stamp or the wanted folder isn't the child's (REQ-RELOAD-06), that folder and stamp didn't already fail, and no request has been in flight for less than two minutes (`RELOAD_WAIT_MS`). Otherwise it records the calls it waits on (`waitingOn`). A call that runs longer never loses its server: `adopt` keeps the old child alive as retired until it has answered (`callsOf`), its answer and progress still reach the client (`fromRetired`), and only after an hour (`HELD_CALL_MAX_MS`) with no job left is it answered with `logMcpRestarted` and stopped. Before 28 December 2026 such a call was dropped and its server stopped, which cut an update off halfway: installing new code is what made the server reload. A running job never holds the new code back: when the old child still has jobs (`jobsRunning`, jobs in `listJobs` whose pid is the child's, still running), `adopt` keeps it alive as retired instead of killing it, every new call goes to the new child, and `sweepRetired` on each `tick` stops a retired child once its jobs end. A two-hour queue run once kept the old code serving every call for two hours. It runs on every request and on a timer (`tick`). The stamp it reads is cached (`codeStampWatcher`): reading it never walks the source tree. A file watcher marks it dirty when a `.ts` or `.py` file changes, and the timer walks the tree again only then, or once a minute in case a watch event was lost. So no tool call waits on the walk, which took about 79 ms per call (issue #99).
- `reload` starts a new child and writes the saved `initialize` to it with its own id. A client on the newer protocol (2026-07-28) never sends `initialize`, so the new child gets a `server/discover` with that id instead (`discoverProbe`). Before 23 December 2026 such a session never moved to new code, and its old server kept restarting everyone's watchers by an old rule (issue #605).
- The child's answer to that id isn't forwarded.
- When it comes, the proxy sends `notifications/initialized` to the new child, stops the old one (`killed`, so its exit isn't a crash), sends `notifications/tools/list_changed` to the client and passes on the lines it queued meanwhile. A client on the newer protocol gets neither notification: it reads the list again by itself.

Checked by: code and SubQ

### REQ-RELOAD-03: A crash or a failed start never leaves the client hanging

When the child exits on its own, every request in flight gets a JSON-RPC error with `logMcpRestarted` (`restartedMidCall`), and the child is started again with `initialize` replayed, or probed for a client on the newer protocol. More than 5 crashes in a minute stop the restarts until the code changes again. A new child that exits or doesn't answer that first message within 30 s is stopped. The old child keeps serving, `lastError` says why, and the same folder and stamp aren't tried again. When the old child dies while a new one is starting, the new one takes over and no second one is started. A request that comes while no child is running is answered with the same error.

Checked by: code and SubQ

### REQ-RELOAD-04: Its state is recorded and the hook reads it

`runReloadProxy` writes the proxy's state to log.db's `state` table (scope `mcpReload`, keyed by `reloadStateFile`, `LOG_MCP_RELOAD_FILE`, REQ-STORAGE-17): the proxy and child pids, the child's stamp, the reloads, `waitingOn` and `lastError`. Each reload is logged to stderr and the live log. `staleServerLine` reads it (`readProxyState`). While the proxy is alive, it never tells the owner to restart, only what the reload waits on or why the new code failed.

Checked by: code and SubQ

### REQ-RELOAD-05: A call the client cancels is caught, finished and kept

When the client cancels a call (`notifications/cancelled`), the proxy stops counting it as in flight (`cancelledId`), so it never holds a reload back, and logs which tool was cancelled after how long; `waitingOn` names each call still in flight with its tool and how long it has run (`callName`). The server runs the cancelled call to its end, so nothing is left half done, and says so in the live log (`✕ the client cancelled call …`). An ordinary call's answer is kept as a job (`startJob`, `finishJob`, `cancelledByClient`) to be read with `jobStatus`, and its timing marks it (`cancelledByClient`, `keptAsJob`); a job keeps running and says how to follow it.

Checked by: code and SubQ

### REQ-RELOAD-06: An open session follows the installed log to another folder

The installed log is the folder the global `@listeningkit/log` link points at (`installedRoot`, `src/release/installed/index.ts`). A proxy that started from that folder follows the link: `rootFollower` checks it on the timer, and when it points somewhere else the proxy starts the next child from there, even when that folder's files are older. It then says the tools changed and records its new folder (`recordMcpProcess`, `childRoot`). A proxy started from any other folder, such as a worktree, stays where it is. A link that leads nowhere changes nothing.

The switch is modelled in `src/mcp/reload/reloadProxyModel/` (TLA+): each call is answered at most once and none is lost, a session loses its server only when that server crashes, no server is left running unused, and the session ends on the wanted code unless that code was tried and failed. `crosscheck/replay.ts` replays runs of the real `ReloadProxy` against the model.

Checked by: code and SubQ

### REQ-RELOAD-07: Setup points every app at the installed log

`log setup` and `log launch --setup` write log's folder into Claude desktop's config (`claudeDesktopServer`), Hermes and OpenCode. The folder is the installed log (`installedRoot`), whichever copy of log runs the setup. Only when no log is installed is it the copy's main checkout, or the copy itself. In December 2026 a test run in a temporary copy pointed Claude desktop at that copy. A test run uses its own folders for all three apps (`LOG_CLAUDE_DESKTOP_DIR`, `LOG_HERMES_DIR` and `LOG_OPENCODE_DIR` in `scripts/tests/preload.ts`), so it never changes the owner's settings.

Checked by: code and SubQ
