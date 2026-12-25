import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mergeAnswers, oldServersAnswer } from '../../agentHooks/answers/client'
import { memoryBlockStore } from '../../agentHooks/sessionBlocks/index'
import { installedRoot, rootFollower, sameFolder } from '../../release/installed/index'
import { oldServerNotice, oldServers, SAY_AGAIN_MS } from './index'
import type { McpProcess } from '../processes/index'

const base = mkdtempSync(join(tmpdir(), 'oldServers-'))
function checkout(name: string, version: string, worktree = false): string {
  const root = join(base, name)
  mkdirSync(join(root, 'bin'), { recursive: true })
  writeFileSync(join(root, 'bin', 'logMcp.ts'), '')
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'log', version }))
  if (worktree) writeFileSync(join(root, '.git'), 'gitdir: elsewhere')
  return root
}
const fresh = checkout('log', '0.8.1')
const old = checkout('logOld', '0.6.0')
const tree = checkout('tree', '0.6.0', true)
let pid = 100
const server = (root: string, extra: Partial<McpProcess> = {}): McpProcess => ({ pid: pid++, parentPid: null, role: 'proxy', startedAt: '2026-01-01T00:00:00.000Z', root, alive: true, ...extra })
const deps = (processes: McpProcess[], startedOf = () => '2026-01-01T00:00:00.000Z' as string | null) => ({ installed: () => fresh, processes: () => processes, startedOf })
const raw = (session: string) => JSON.stringify({ session_id: session })

describe('open servers on another log are said loudly', () => {
  test('only a real server outside the installed folder counts', () => {
    const stale = server(old)
    expect(oldServers(deps([server(fresh), server(tree), server(old, { role: 'child' }), stale])).map((s) => s.pid)).toEqual([stale.pid])
    expect(oldServers(deps([server(old)], () => '2026-02-01T00:00:00.000Z'))).toEqual([])
    expect(oldServerNotice(deps([server(fresh)]))).toBeNull()
  })

  test('the owner sees it themself, every session hears it, and it comes back until it is fixed', () => {
    const store = memoryBlockStore()
    const processes = [server(old)]
    const say = (session: string, now: number, list = processes) => mergeAnswers('UserPromptSubmit', [oldServersAnswer('UserPromptSubmit', raw(session), () => oldServerNotice(deps(list)), { store }, now)])
    expect(String(say('a', 0)?.systemMessage)).toContain('log 0.6.0 from logOld')
    expect(String(say('b', 0)?.systemMessage)).toContain('log 0.8.1 from log')
    expect(say('a', 1)).toBeNull()
    expect(say('a', SAY_AGAIN_MS)).not.toBeNull()
    expect(say('a', 2 * SAY_AGAIN_MS, [])).toBeNull()
  })
})

describe('a server follows the installed folder', () => {
  test('one started on the installed code moves with the link; one started elsewhere stays', () => {
    const link = join(base, 'link')
    const point = (to: string) => {
      rmSync(link, { force: true, recursive: false })
      symlinkSync(to, link, 'junction')
    }
    point(old)
    const follower = rootFollower(old, () => installedRoot(link))
    const other = rootFollower(tree, () => installedRoot(link))
    expect(follower.refresh()).toBe(false)
    renameSync(link, join(base, 'spare'))
    expect(follower.refresh()).toBe(false)
    point(fresh)
    expect(follower.refresh()).toBe(true)
    expect(sameFolder(follower.current(), fresh)).toBe(true)
    expect(other.refresh()).toBe(false)
  })
})
