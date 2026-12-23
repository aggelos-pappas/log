import { basename } from 'node:path'
import { processStartedAt, sameProcess } from '../../../inbox/watch/index.ts'
import { installedRoot, isWorktree, sameFolder, versionAt } from '../../../release/installed/index.ts'
import { liveMcpProcesses } from '../../processes/index.ts'
import type { McpProcess } from '../../processes/index.ts'

const START_TOLERANCE_MS = 120_000
export const SAY_AGAIN_MS = 30 * 60_000

export interface OldServer {
  pid: number
  root: string
  version: string | null
}

export interface OldServerDeps {
  installed?: () => string | null
  processes?: () => McpProcess[]
  startedOf?: (pid: number) => string | null
  versionOf?: (root: string) => string | null
}

export interface OldServerNotice {
  fingerprint: string
  forOwner: string
  forAgent: string
}

const confirmed = new Map<string, boolean>()

function stillThatProcess(each: McpProcess, startedOf: (pid: number) => string | null): boolean {
  const key = `${each.pid}|${each.startedAt}`
  const known = confirmed.get(key)
  if (known !== undefined) return known
  const actual = startedOf(each.pid)
  if (!actual) return false
  const same = sameProcess(each.startedAt, actual, START_TOLERANCE_MS)
  confirmed.set(key, same)
  return same
}

export function oldServers(deps: OldServerDeps = {}): OldServer[] {
  const installed = (deps.installed ?? installedRoot)()
  if (!installed) return []
  return (deps.processes ?? liveMcpProcesses)()
    .filter((each) => each.role !== 'child' && each.root && !sameFolder(each.root, installed) && !isWorktree(each.root))
    .filter((each) => stillThatProcess(each, deps.startedOf ?? processStartedAt))
    .map((each) => ({ pid: each.pid, root: each.root as string, version: (deps.versionOf ?? versionAt)(each.root as string) }))
}

export function oldServerNotice(deps: OldServerDeps = {}): OldServerNotice | null {
  const old = oldServers(deps)
  const installed = (deps.installed ?? installedRoot)()
  if (!old.length || !installed) return null
  const versionOf = deps.versionOf ?? versionAt
  const named = (root: string, version: string | null) => `${version ? `log ${version}` : 'log'} from ${basename(root)}`
  const groups = [...new Set(old.map((each) => named(each.root, each.version)))].join(' and ')
  const now = named(installed, versionOf(installed))
  const count = old.length === 1 ? '1 open log server still runs' : `${old.length} open log servers still run`
  const forOwner = `LOG IS OUT OF DATE IN SOME OPEN SESSIONS: ${count} ${groups}. The installed one is ${now}. Restart Claude and Codex once to move them over.`
  return {
    fingerprint: `${installed}|${old.map((each) => `${each.pid}:${each.root}`).sort().join(',')}`,
    forOwner,
    forAgent: `>>> OLD LOG SERVERS: ${count} ${groups} (pid ${old.map((each) => each.pid).join(', ')}), while the installed log is ${now} at ${installed}. Tell the owner now, before the rest of your answer, and never say log is up to date while this shows. A server that started before this version cannot switch folders by itself, so it needs one restart of the app that holds it; a server started on the installed code follows every later switch by itself. Never stop those servers yourself: other open sessions use them.`,
  }
}
