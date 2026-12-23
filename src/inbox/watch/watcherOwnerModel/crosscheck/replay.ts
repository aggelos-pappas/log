import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const REPO = process.env.LOG_REPLAY_REPO ?? join(import.meta.dir, '..', '..', '..', '..', '..')
const MODEL = process.env.LOG_REPLAY_MODEL ?? join(import.meta.dir, '..')
const root = mkdtempSync(join(tmpdir(), 'watcherReplay-'))
process.env.LOG_HOME = join(root, 'home')
process.env.LOG_INBOX_STATE = join(root, 'inbox')
process.env.LOG_DB = join(root, 'log.db')
process.env.LOG_GRAPH_OWNER = 'off'

const { claimWatcher, ensureLiveWatchers, releaseWatcher, stopStaleWatchers } = await import(join(REPO, 'src/inbox/watch/client.ts'))
const { replaceHungOwners } = await import(join(REPO, 'src/inbox/relay/client.ts'))
const { reconcileWatchers, watcherRows } = await import(join(REPO, 'src/platformKit/watcher/client.ts'))
const { db } = await import(join(REPO, 'src/inbox/store/index.ts'))

const PLATFORM = 'slack'
const PIDS = [1, 2, 3]
const REAL_PID = 900_000
const INSTANCES = [1, 2, 3, 4, 5, 6, 7, 8]
const FOREIGN = 99
const HOST = 100
const realPid = (pid: number): number => REAL_PID + pid
const modelPid = (pid: number): number => (pid ? pid - REAL_PID : 0)

let state = (Number(process.env.PDD_SEED ?? 1) >>> 0) || 1
const random = (): number => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)]

type Phase = 'dead' | 'starting' | 'live' | 'hungStart' | 'hungLive'
interface Seen { ev: string; i: number; p: number; ps: Phase[]; active: boolean; pid: number; inst: number; fresh: boolean; seen: boolean; filePid: number; fileInst: number; old: boolean; unread: boolean; survive: boolean; occ: number[] }

let clock = Date.now()
const stats = { reused: 0, samePid: 0, hung: 0, claims: 0, maxOwners: 0, stopped: 0, hosted: 0 }

function asPid<T>(pid: number, startedAt: number, work: () => T): T {
  const pidBefore = process.pid
  const uptime = process.uptime
  Object.defineProperty(process, 'pid', { value: realPid(pid), configurable: true, writable: true })
  process.uptime = () => (Date.now() - startedAt) / 1000
  try {
    return work()
  } finally {
    process.uptime = uptime
    Object.defineProperty(process, 'pid', { value: pidBefore, configurable: true, writable: true })
  }
}

function trace(name: string, steps: number, forced: readonly string[] = []): { seen: Seen[]; problems: string[] } {
  const ps: Phase[] = INSTANCES.map(() => 'dead')
  const pidOf = INSTANCES.map(() => 0)
  const startOf = INSTANCES.map(() => 0)
  const occ = new Map<number, number>()
  const foreignStart = new Map<number, number>()
  const problems: string[] = []
  const seen: Seen[] = []
  let fileInst = 0
  let fileText = ''
  let rowInst = 0
  let old = false
  const path = join(process.env.LOG_INBOX_STATE!, PLATFORM, name, 'watch.pid')
  mkdirSync(join(path, '..'), { recursive: true })
  const alive = (pid: number): boolean => occ.has(modelPid(pid))
  let unread = false
  let survive = false
  let lastPass = clock
  const startedOf = (pid: number): string | null => {
    if (unread) return null
    const who = occ.get(modelPid(pid))
    if (who === undefined) return null
    return new Date(who === FOREIGN ? foreignStart.get(modelPid(pid))! : startOf[(who > HOST ? who - HOST : who) - 1]).toISOString()
  }
  const die = (i: number): void => {
    ps[i - 1] = 'dead'
    occ.delete(pidOf[i - 1])
  }
  const kill = (pid: number): void => {
    const who = occ.get(modelPid(pid))
    if (who === undefined) return
    if (survive) return
    if (who >= FOREIGN) problems.push(`${name}: killed a process that isn't a watcher`)
    else die(who)
  }
  const row = () => db().prepare('SELECT pid, heartbeat, status, staleSeenAt, generation FROM owners WHERE platform = ? AND account = ?').get(PLATFORM, name) as { pid: number; heartbeat: string; status: string; staleSeenAt: string | null; generation: number } | null
  const readFile = (): number => (existsSync(path) ? Number(readFileSync(path, 'utf8').trim()) || 0 : 0)
  const stampFile = (): void => {
    if (!existsSync(path)) {
      fileText = ''
      fileInst = 0
      old = false
      return
    }
    const text = `${readFileSync(path, 'utf8')}|${statSync(path).mtimeMs}`
    if (text === fileText) return
    utimesSync(path, clock / 1000, clock / 1000)
    fileText = `${readFileSync(path, 'utf8')}|${statSync(path).mtimeMs}`
    const holds = occ.get(modelPid(readFile())) ?? 0
    fileInst = holds > HOST ? holds - HOST : holds
    old = false
  }
  const beat = (): void => {
    for (const i of INSTANCES) if (ps[i - 1] === 'live') db().prepare("UPDATE owners SET heartbeat = ?, status = 'live', staleSeenAt = NULL WHERE platform = ? AND account = ? AND pid = ?").run(new Date(clock).toISOString(), PLATFORM, name, realPid(pidOf[i - 1]))
  }
  const note = (ev: string, i = 0, p = 0): void => {
    stampFile()
    const r = row()
    const fresh = !!r && clock - Date.parse(r.heartbeat) < 60_000
    seen.push({ ev, i, p, ps: [...ps], active: !!r && r.status !== 'stopped', pid: r ? modelPid(r.pid) : 0, inst: rowInst, fresh, seen: !!r?.staleSeenAt, filePid: modelPid(readFile()), fileInst, old, unread, survive, occ: PIDS.map((q) => occ.get(q) ?? 0) })
    const owners = ps.filter((s) => s === 'live' || s === 'hungLive').length
    stats.maxOwners = Math.max(stats.maxOwners, owners)
    if (owners > 1) problems.push(`${name}: ${owners} watchers hold the account after ${ev}`)
    const [shown] = watcherRowsPure()
    if (shown && shown.state === 'live' && !fresh) problems.push(`${name}: a stale heartbeat reads live after ${ev}`)
  }
  const watcherRowsPure = (): { state: string }[] => {
    const kept = db().prepare('SELECT * FROM owners WHERE platform = ? AND account = ?').get(PLATFORM, name) as Record<string, unknown> | null
    const out = watcherRows({ platform: PLATFORM, account: name }, alive, db(), startedOf, new Date(clock)) as { state: string }[]
    if (kept) db().prepare('UPDATE owners SET status = ?, staleSeenAt = ?, port = ?, token = ?, subscribers = ? WHERE platform = ? AND account = ?').run(kept.status as string, kept.staleSeenAt as string | null, kept.port as number, kept.token as string, kept.subscribers as number, PLATFORM, name)
    return out
  }
  const known = (p: number): boolean => p === (row() ? modelPid(row()!.pid) : 0) || p === modelPid(readFile())
  const freePids = (): number[] => {
    const free = PIDS.filter((p) => !occ.has(p))
    const spare = free.filter((p) => !known(p))
    return [...free.filter(known), ...spare.slice(0, 1)]
  }
  const start = (): number | null => {
    stampFile()
    const i = INSTANCES.find((n) => ps[n - 1] === 'dead' && n !== rowInst && n !== fileInst && ![...occ.values()].includes(HOST + n))
    const p = pick(freePids())
    if (!i || !p) return null
    clock += 6_000
    ps[i - 1] = 'starting'
    pidOf[i - 1] = p
    startOf[i - 1] = clock
    occ.set(p, i)
    spawned = { i, p }
    return realPid(p)
  }
  let spawned = { i: 0, p: 0 }
  const advance = (ms: number): void => {
    clock += ms
    beat()
  }
  const settled = (): boolean => !ps.includes('starting')
  const quiet = (): void => {
    advance(11_000)
    const r = row()
    if (r && clock - Date.parse(r.heartbeat) >= 60_000 && seen.length && seen[seen.length - 1].fresh) note('goStale')
  }
  const events: Record<string, (hosted?: boolean) => void> = {
    pass: () => {
      quiet()
      lastPass = clock
      spawned = { i: 0, p: 0 }
      const replaced = replaceHungOwners(PLATFORM, [name], clock, alive, kill, startedOf)
      if (replaced.length) stats.hung++
      ensureLiveWatchers(PLATFORM, [name], start, alive, startedOf, kill, clock)
      note('pass', spawned.i, spawned.p)
    },
    passUnread: () => {
      unread = true
      events.pass()
      unread = false
    },
    passSurvive: () => {
      survive = true
      events.pass()
      survive = false
    },
    stopStale: () => {
      const pid = readFile()
      if (!pid || !alive(pid)) return
      quiet()
      spawned = { i: 0, p: 0 }
      stopStaleWatchers(PLATFORM, [name], clock + 60_000, alive, kill, startedOf)
      ensureLiveWatchers(PLATFORM, [name], start, alive, startedOf, kill, clock)
      stats.stopped++
      note('stopStale', spawned.i, spawned.p)
    },
    endHosted: () => events.end(true),
    reconcile: () => {
      quiet()
      reconcileWatchers(alive, new Date(clock), db(), startedOf)
      note('reconcile')
    },
    claim: () => {
      const ready = INSTANCES.filter((n) => ps[n - 1] === 'starting')
      if (!ready.length) return
      quiet()
      const i = pick(ready)
      const p = pidOf[i - 1]
      const before = row()
      if (before && modelPid(before.pid) === p && rowInst !== i) stats.samePid++
      if (before && before.status !== 'stopped' && occ.has(modelPid(before.pid)) && occ.get(modelPid(before.pid)) !== rowInst && modelPid(before.pid) !== p) stats.reused++
      const result = asPid(p, startOf[i - 1], () => claimWatcher(PLATFORM, name, realPid(p), alive, new Date(clock), startedOf)) as { ok: boolean }
      if (result.ok) {
        ps[i - 1] = 'live'
        rowInst = i
        stats.claims++
        const now = row()
        if (before && now && rowInst && now.generation === before.generation) problems.push(`${name}: a new watcher kept the old generation, so no catch-up gap opened`)
        beat()
      } else die(i)
      note('claim', i)
    },
    crash: () => {
      const up = INSTANCES.filter((n) => ps[n - 1] !== 'dead')
      if (!up.length) return
      const i = pick(up)
      die(i)
      note('crash', i)
    },
    hang: () => {
      const up = INSTANCES.filter((n) => ps[n - 1] === 'live' || ps[n - 1] === 'starting')
      if (!up.length) return
      const i = pick(up)
      ps[i - 1] = ps[i - 1] === 'live' ? 'hungLive' : 'hungStart'
      note('hang', i)
    },
    wake: () => {
      const up = INSTANCES.filter((n) => ps[n - 1].startsWith('hung'))
      if (!up.length) return
      const i = pick(up)
      ps[i - 1] = ps[i - 1] === 'hungLive' ? 'live' : 'starting'
      note('wake', i)
      if (ps[i - 1] !== 'live') return
      beat()
      note('beat', i)
    },
    end: (wanted = false) => {
      const hosted = wanted && ![...occ.values()].some((who) => who >= FOREIGN)
      const up = INSTANCES.filter((n) => ps[n - 1] === 'live')
      if (!up.length) return
      const i = pick(up)
      const p = pidOf[i - 1]
      asPid(p, startOf[i - 1], () => releaseWatcher(PLATFORM, name, realPid(p)))
      db().prepare('UPDATE owners SET heartbeat = ? WHERE platform = ? AND account = ? AND pid = ?').run(new Date(clock).toISOString(), PLATFORM, name, realPid(p))
      die(i)
      if (hosted) {
        occ.set(p, HOST + i)
        stats.hosted++
      }
      note('end', i)
    },
    foreignTakes: () => {
      const free = freePids()
      if (!free.length || [...occ.values()].some((who) => who >= FOREIGN)) return
      const p = pick(free)
      clock += 6_000
      beat()
      occ.set(p, FOREIGN)
      foreignStart.set(p, clock)
      note('foreignTakes', 0, p)
    },
    foreignLeaves: () => {
      const p = [...occ.entries()].find(([, who]) => who >= FOREIGN)?.[0]
      if (!p) return
      occ.delete(p)
      note('foreignLeaves', 0, p)
    },
    longWait: () => {
      if (!settled() || clock - lastPass > 400_000) return
      const r = row()
      const freshBefore = !!r && clock - Date.parse(r.heartbeat) < 60_000
      advance(130_000)
      const after = row()
      if (after && freshBefore && clock - Date.parse(after.heartbeat) >= 60_000) note('goStale')
      if (readFile() && !old) {
        old = true
        note('growOld')
      }
    },
  }
  const bag = ['pass', 'pass', 'pass', 'claim', 'claim', 'claim', 'longWait', 'longWait', 'crash', 'hang', 'wake', 'end', 'foreignTakes', 'foreignTakes', 'foreignLeaves', 'reconcile', 'passUnread', 'passSurvive', 'stopStale', 'endHosted']
  note('init')
  for (const ev of forced) events[ev]()
  for (let n = 0; n < steps; n++) events[pick(bag)]()
  for (let n = 0; n < 8 && !(ps.filter((s) => s === 'live').length === 1 && row()?.status !== 'stopped'); n++) {
    events.longWait()
    events.pass()
    while (ps.includes('starting')) events.claim()
  }
  if (ps.filter((s) => s === 'live').length !== 1) problems.push(`${name}: no watcher came back within 8 supervisor passes`)
  db().prepare('DELETE FROM owners WHERE platform = ? AND account = ?').run(PLATFORM, name)
  return { seen, problems }
}

const EDGES: readonly (readonly string[])[] = [
  ['pass', 'claim', 'crash', 'pass', 'claim'],
  ['pass', 'claim', 'crash', 'foreignTakes', 'longWait', 'pass', 'claim'],
  ['pass', 'claim', 'hang', 'longWait', 'pass', 'pass', 'claim'],
  ['pass', 'hang', 'longWait', 'pass', 'claim'],
  ['pass', 'claim', 'end', 'pass', 'claim'],
  ['pass', 'claim', 'endHosted', 'longWait', 'pass', 'claim'],
  ['pass', 'claim', 'hang', 'longWait', 'pass', 'passSurvive', 'pass', 'pass', 'claim'],
  ['pass', 'claim', 'crash', 'foreignTakes', 'longWait', 'pass', 'passUnread', 'pass', 'claim'],
  ['pass', 'claim', 'stopStale', 'pass', 'claim'],
  ['pass', 'claim', 'crash', 'foreignTakes', 'longWait', 'pass', 'stopStale', 'pass', 'claim'],
  ['pass', 'claim', 'crash', 'foreignTakes', 'longWait', 'reconcile', 'pass', 'claim'],
]
const cases = Number(process.env.PDD_CASES ?? 60)
const traces: { seen: Seen[]; problems: string[] }[] = []
for (const [n, forced] of EDGES.entries()) traces.push(trace(`edge${n}`, 0, forced))
for (let n = 0; n < cases; n++) traces.push(trace(`case${n}`, 14))

const bool = (b: boolean): string => (b ? 'TRUE' : 'FALSE')
const step = (s: Seen): string => `[ev |-> "${s.ev}", i |-> ${s.i}, p |-> ${s.p}, ps |-> <<${s.ps.map((x) => `"${x}"`).join(', ')}>>, active |-> ${bool(s.active)}, pid |-> ${s.pid}, inst |-> ${s.inst}, fresh |-> ${bool(s.fresh)}, seen |-> ${bool(s.seen)}, fpid |-> ${s.filePid}, old |-> ${bool(s.old)}, unread |-> ${bool(s.unread)}, survive |-> ${bool(s.survive)}, occ |-> <<${s.occ.join(', ')}>>]`
const work = join(root, 'tla')
mkdirSync(work, { recursive: true })
writeFileSync(join(work, 'Traces.tla'), `---- MODULE Traces ----\nTraces == <<\n${traces.map((t) => `<<${t.seen.map(step).join(',\n  ')}>>`).join(',\n')}\n>>\n====\n`)
for (const [from, to] of [[join(MODEL, 'WatcherOwner.tla'), 'WatcherOwner.tla'], [join(import.meta.dir, 'Replay.tla'), 'Replay.tla'], [join(import.meta.dir, 'Replay.cfg'), 'Replay.cfg']] as const) writeFileSync(join(work, to), readFileSync(from))
const tools = process.env.PDD_KIT_TOOLS_HOME ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '', '.pdd-kit', 'tools')
const jres = join(tools, ['temurin', 'jre'].join('-'))
const java = join(jres, readdirSync(jres).sort().at(-1)!, 'bin', 'java')
const run = spawnSync(java, ['-XX:+UseParallelGC', '-Xmx4g', `-Djava.io.tmpdir=${work}`, '-cp', join(tools, 'tla2tools', '1.7.4', 'tla2tools.jar'), 'tlc2.TLC', '-checkpoint', '0', '-metadir', join(work, 'states'), '-config', 'Replay.cfg', 'Replay.tla'], { cwd: work, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 })
const said = `${run.stdout}${run.stderr}`
const passed = run.status === 0 && said.includes('Model checking completed. No error has been found.')
const problems = traces.flatMap((t) => t.problems)
if (!passed) console.error(said.split('\n').filter((l) => !/^(Parsing|Semantic)/.test(l)).join('\n').slice(0, Number(process.env.LOG_REPLAY_SAY ?? 6000)))
if (process.env.LOG_REPLAY_KEEP) writeFileSync(process.env.LOG_REPLAY_KEEP, JSON.stringify(traces.map((t) => t.seen)))
db().close?.()
try {
  rmSync(work, { recursive: true, force: true })
  rmSync(root, { recursive: true, force: true })
} catch {}
console.error(`steps ${traces.reduce((n, t) => n + t.seen.length, 0)}; ${JSON.stringify(stats)}; states ${/(\d+) distinct states found, 0/.exec(said)?.[1] ?? '?'}`)
console.log(JSON.stringify({ cases, edge_cases: EDGES.length, disagreements: problems.length + (passed ? 0 : 1), replayed: passed ? traces.length : 0, examples: [...problems.slice(0, 5), ...(passed ? [] : ['TLC refused a step'])] }))
