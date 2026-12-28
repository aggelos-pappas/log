import { noul } from 'jev-spec'
import { MET, NOT_VIOLATED } from '../types'

const PROXY = 'src/mcp/reload/client.ts'
const MESSAGE = 'src/mcp/reload/helpers/message.ts'
const BIN = 'bin/logMcp.ts'
const FRESHNESS = 'src/mcp/freshness/client.ts'
const SERVER = 'src/mcp/server/index.ts'
const INSTALLED = 'src/release/installed/index.ts'
const DESKTOP = 'src/cli/setup/helpers/claudeDesktop.ts'
const SETUP = 'src/cli/setup/index.ts'
const LAUNCH = 'src/cli/launch/index.ts'
const PRELOAD = 'scripts/tests/preload.ts'

export const mcpReload = {
  description: 'The log MCP server reloads its code under a proxy that never exits, waiting for calls and jobs, so Claude Code is never restarted for new code',
  specPath: 'docs/specs/mcpReload.md',
  codePaths: [PROXY, MESSAGE, BIN, FRESHNESS, SERVER, INSTALLED, DESKTOP, SETUP, LAUNCH, PRELOAD],
  anchors: {
    'REQ-RELOAD-01': [
      { kind: 'symbol', file: PROXY, name: 'runReloadProxy' },
      { kind: 'symbol', file: PROXY, name: 'ReloadProxy' },
      { kind: 'uses', file: BIN, name: 'runReloadProxy' },
      { kind: 'string', file: BIN, includes: '--child' },
    ],
    'REQ-RELOAD-02': [
      { kind: 'symbol', file: MESSAGE, name: 'replayedInitialize' },
      { kind: 'symbol', file: MESSAGE, name: 'discoverProbe' },
      { kind: 'uses', file: PROXY, name: 'isModernMessage' },
      { kind: 'symbol', file: MESSAGE, name: 'toolsChanged' },
      { kind: 'uses', file: PROXY, name: 'listJobs' },
      { kind: 'uses', file: PROXY, name: 'codeStampWatcher' },
      { kind: 'uses', file: PROXY, name: 'HELD_CALL_MAX_MS' },
    ],
    'REQ-RELOAD-03': [
      { kind: 'symbol', file: MESSAGE, name: 'restartedMidCall' },
      { kind: 'string', file: MESSAGE, includes: 'notifications/tools/list_changed' },
    ],
    'REQ-RELOAD-04': [
      { kind: 'symbol', file: PROXY, name: 'reloadStateFile' },
      { kind: 'symbol', file: FRESHNESS, name: 'readProxyState' },
      { kind: 'symbol', file: FRESHNESS, name: 'staleServerLine' },
    ],
    'REQ-RELOAD-06': [
      { kind: 'symbol', file: INSTALLED, name: 'installedRoot' },
      { kind: 'symbol', file: INSTALLED, name: 'rootFollower' },
      { kind: 'uses', file: PROXY, name: 'rootFollower' },
      { kind: 'uses', file: PROXY, name: 'recordMcpProcess' },
    ],
    'REQ-RELOAD-05': [
      { kind: 'symbol', file: MESSAGE, name: 'cancelledId' },
      { kind: 'symbol', file: MESSAGE, name: 'callName' },
      { kind: 'uses', file: PROXY, name: 'cancelledId' },
      { kind: 'uses', file: SERVER, name: 'cancelledByClient' },
      { kind: 'uses', file: SERVER, name: 'clientCancelled' },
      { kind: 'string', file: SERVER, includes: 'the client cancelled call' },
    ],
    'REQ-RELOAD-07': [
      { kind: 'uses', file: DESKTOP, name: 'installedRoot' },
      { kind: 'uses', file: SETUP, name: 'installedRoot' },
      { kind: 'uses', file: LAUNCH, name: 'installedRoot' },
      { kind: 'uses', file: PRELOAD, name: 'LOG_CLAUDE_DESKTOP_DIR' },
    ],
  },
  rubrics: {
    'REQ-RELOAD-01': noul('Does bin/logMcp.ts run runReloadProxy unless --child, --http or LOG_MCP_RELOAD=off, and does the proxy spawn bin/logMcp.ts --child, forward every line both ways, keep the initialize request, track forwarded requests until answered, and exit only when stdin closes?'),
    'REQ-RELOAD-02': noul('Is reloadDue true only when the cached code stamp (codeStampWatcher, read without walking the tree, refreshed on the timer after a file change or the backstop) is newer than the child stamp or the wanted folder is not the child folder, that folder and stamp have not failed before, no request has been in flight for less than RELOAD_WAIT_MS, recording waitingOn otherwise; does adopt keep an old child with a running job or an unanswered call alive as retired, pass that call\'s answer to the client and stop the child only once both are done or the call passed HELD_CALL_MAX_MS; and does a reload replay initialize to a new child under its own id (or, for a client on the newer protocol, send it server/discover under that id), not forward that answer, then send notifications/initialized and notifications/tools/list_changed only when initialize was replayed, kill the old child marked as killed and flush the queued lines?'),
    'REQ-RELOAD-03': noul('When the child exits unexpectedly, is every in-flight request answered with restartedMidCall and the child restarted with initialize replayed, with restarts stopped after more than 5 crashes in a minute; is a new child that exits or misses initialize within 30 s killed while the old child keeps serving with lastError set and that folder and stamp not retried; when the old child exits while a new one is starting, is no second one started; and is a request with no child running answered with the same error?'),
    'REQ-RELOAD-04': noul('Does runReloadProxy write the proxy state (pids, child stamp, reloads, waitingOn, lastError) to reloadStateFile and log each reload, and does staleServerLine, through readProxyState, never tell the owner to restart while the proxy pid is alive, giving only lastError or waitingOn?'),
    'REQ-RELOAD-05': noul('When the client sends notifications/cancelled, does the proxy drop that request from its in-flight calls and log which tool it was, does waitingOn name each in-flight call with its tool and seconds, and does the server, given the request signal, let the call run to its end, log that the client cancelled it, keep the answer of an ordinary call as a finished job marked cancelledByClient, and mark its timing?'),
    'REQ-RELOAD-06': noul('Does rootFollower follow installedRoot only when the proxy started from the installed folder, keep its folder when the link leads nowhere or the proxy started elsewhere, and does runReloadProxy refresh it on its timer, start the next child from the folder it names whatever the age of its files, and record the proxy again with the child folder?'),
    'REQ-RELOAD-07': noul('Do log setup and log launch --setup give Claude desktop, Hermes and OpenCode the installed log folder (installedRoot) whichever copy runs them, falling back to the main checkout or the copy itself only when no log is installed, and does the test preload give a test run its own folders for all three?'),
    unspecifiedBehavior: noul('Does the proxy ever exit while the client is connected, kill a child while a call or job runs in it on a code change, swallow a client request without an answer, or forward the replayed initialize answer to the client, by a route the specification does not describe?'),
  },
  assertions: {
    'REQ-RELOAD-01': MET,
    'REQ-RELOAD-02': MET,
    'REQ-RELOAD-03': MET,
    'REQ-RELOAD-04': MET,
    'REQ-RELOAD-05': MET,
    'REQ-RELOAD-06': MET,
    'REQ-RELOAD-07': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
