import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const REPO = process.env.LOG_REPLAY_REPO ?? join(import.meta.dir, '..', '..', '..', '..', '..')
const MODEL = join(import.meta.dir, '..')
const root = mkdtempSync(join(tmpdir(), 'reloadReplay-'))
process.env.LOG_HOME = join(root, 'home')
process.env.LOG_DB = join(root, 'log.db')
const { ReloadProxy } = await import(join(REPO, 'src/mcp/reload/index.ts'))

const CODES = [1, 2, 3, 4]
const BAD = 4
const CALLS = 30

let state = (Number(process.env.PDD_SEED ?? 1) >>> 0) || 1
const random = (): number => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)]

interface Server { code: number; dead: boolean; lines: string[]; events: { onLine: (line: string) => void; onExit: (code: number | null) => void } }
interface Seen { ev: string; arg: number; want: number; cur: number; swap: number; failed: number; pending: number[]; queue: number[]; done: number[]; procs: number }
interface Inside { current: { root: string } | null; swap: { slot: { root: string }; replayId: string } | null; failedCode: string | null; pending: Map<string, { id: number }>; queue: string[] }

const codeOf = (text: string | undefined | null): number => (text ? Number(text.split('|')[0]) : 0)

const META = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} }

function trace(steps: number, forced: readonly string[] = []): Seen[] {
  const modern = random() < 0.5
  const servers: Server[] = []
  const done = Array.from({ length: CALLS }, () => 0)
  const seen: Seen[] = []
  let want = 1
  let clock = 0
  let next = 1
  const proxy = new ReloadProxy({
    startChild: (events: Server['events'], from: string) => {
      const server: Server = { code: Number(from), dead: false, lines: [], events }
      servers.push(server)
      return { pid: servers.length, write: (line: string) => void server.lines.push(line), kill: () => void (server.dead = true) }
    },
    stamp: () => 1,
    root: () => String(want),
    jobsRunning: () => [],
    toClient: (line: string) => {
      const id = (JSON.parse(line) as { id?: number }).id
      if (typeof id === 'number' && id > 0) done[id - 1]++
    },
    log: () => {},
    record: () => {},
    now: () => clock,
  })
  const inside = proxy as unknown as Inside
  proxy.start()
  proxy.fromClient(JSON.stringify({ jsonrpc: '2.0', id: 0, ...(modern ? { method: 'server/discover', params: { _meta: META } } : { method: 'initialize', params: {} }) }))
  servers[0].events.onLine(JSON.stringify({ jsonrpc: '2.0', id: 0, result: {} }))
  const note = (ev: string, arg = 0) => {
    const kept = inside.queue.map((line) => (JSON.parse(line) as { id: number }).id)
    seen.push({ ev, arg, want, cur: codeOf(inside.current?.root), swap: codeOf(inside.swap?.slot.root), failed: codeOf(inside.failedCode), pending: [...inside.pending.values()].map((p) => p.id), queue: kept, done: [...done], procs: servers.filter((s) => !s.dead).length })
  }
  const serving = () => servers.find((s) => !s.dead && inside.current && s.code === codeOf(inside.current.root) && s !== starting())
  const starting = () => (inside.swap ? servers.at(-1) : undefined)
  const events: Record<string, () => void> = {
    change: () => {
      want = pick(CODES.filter((c) => c !== want))
      note('change', want)
    },
    toGood: () => {
      want = want === 2 ? 3 : 2
      note('change', want)
    },
    toBad: () => {
      if (want === BAD) return
      want = BAD
      note('change', want)
    },
    request: () => {
      if (next > CALLS) return
      const id = next++
      proxy.fromClient(JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'timing', ...(modern ? { _meta: META } : {}) } }))
      note('request', id)
    },
    answer: () => {
      const open = [...inside.pending.values()].map((p) => p.id)
      const server = serving()
      if (!open.length || !server) return
      const id = pick(open)
      server.events.onLine(JSON.stringify({ jsonrpc: '2.0', id, result: {} }))
      note('answer', id)
    },
    tick: () => {
      proxy.tick()
      note('tick')
    },
    settle: () => {
      const server = starting()
      if (!server || !inside.swap) return
      if (server.code === BAD || random() < 0.15) return events.fails()
      server.events.onLine(JSON.stringify({ jsonrpc: '2.0', id: inside.swap.replayId, result: {} }))
      note('works')
    },
    fails: () => {
      const server = starting()
      if (!server) return
      server.dead = true
      server.events.onExit(1)
      note('fails')
    },
    crash: () => {
      const server = serving()
      if (!server) return
      clock += 600_000
      server.dead = true
      server.events.onExit(1)
      note('crash')
    },
    crashAtOnce: () => {
      const server = serving()
      if (!server) return
      server.dead = true
      server.events.onExit(1)
      note('crash')
    },
  }
  const bag = ['request', 'request', 'request', 'answer', 'answer', 'answer', 'tick', 'tick', 'settle', 'settle', 'settle', 'change', 'crash', 'crashAtOnce']
  for (const ev of forced) events[ev]()
  for (let i = 0; i < steps; i++) events[pick(bag)]()
  return seen
}

const crashes = Array.from({ length: 7 }, () => ['crashAtOnce', 'settle']).flat()
const EDGES: readonly (readonly string[])[] = [
  ['toGood', 'request', 'request', 'settle', 'answer', 'answer'],
  ['toBad', 'request', 'settle', 'answer', 'tick', 'toGood', 'tick', 'settle'],
  ['toGood', 'tick', 'request', 'crash', 'settle', 'answer'],
  ['toBad', 'tick', 'request', 'crash', 'settle', 'request', 'toGood', 'tick', 'settle', 'request', 'answer'],
  ['request', 'toGood', 'tick', 'answer', 'tick', 'request', 'toBad', 'settle', 'settle', 'answer'],
  [...crashes, 'request', 'tick', 'toGood', 'tick', 'settle', 'request', 'answer'],
]
const cases = Number(process.env.PDD_CASES ?? 200)
const traces = [...EDGES.map((forced) => trace(0, forced)), ...Array.from({ length: cases }, () => trace(40))]
const step = (s: Seen): string => `[ev |-> "${s.ev}", arg |-> ${s.arg}, want |-> ${s.want}, cur |-> ${s.cur}, swap |-> ${s.swap}, failed |-> ${s.failed}, pending |-> {${s.pending.join(', ')}}, queue |-> <<${s.queue.join(', ')}>>, done |-> <<${s.done.join(', ')}>>, procs |-> ${s.procs}]`
const work = join(root, 'tla')
mkdirSync(work, { recursive: true })
writeFileSync(join(work, 'Traces.tla'), `---- MODULE Traces ----\nTraces == <<\n${traces.map((t) => `<<${t.map(step).join(',\n  ')}>>`).join(',\n')}\n>>\n====\n`)
for (const [from, to] of [[join(MODEL, 'ReloadProxy.tla'), 'ReloadProxy.tla'], [join(import.meta.dir, 'Replay.tla'), 'Replay.tla'], [join(import.meta.dir, 'Replay.cfg'), 'Replay.cfg']] as const) writeFileSync(join(work, to), readFileSync(from))
const tools = process.env.PDD_KIT_TOOLS_HOME ?? join(process.env.USERPROFILE ?? process.env.HOME ?? '', '.pdd-kit', 'tools')
const jres = join(tools, ['temurin', 'jre'].join('-'))
const java = join(jres, readdirSync(jres).sort().at(-1)!, 'bin', 'java')
const run = spawnSync(java, ['-XX:+UseParallelGC', '-Xmx3g', `-Djava.io.tmpdir=${work}`, '-cp', join(tools, 'tla2tools', '1.7.4', 'tla2tools.jar'), 'tlc2.TLC', '-checkpoint', '0', '-metadir', join(work, 'states'), '-config', 'Replay.cfg', 'Replay.tla'], { cwd: work, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 })
const said = `${run.stdout}${run.stderr}`
const passed = run.status === 0 && said.includes('Model checking completed. No error has been found.')
if (!passed) console.error(said.split('\n').filter((l) => !/^(Parsing|Semantic)/.test(l)).join('\n').slice(0, 5000))
const count = (ev: string) => traces.flat().filter((s) => s.ev === ev).length
console.error(`steps ${traces.flat().length}; ${['change', 'request', 'answer', 'tick', 'works', 'fails', 'crash'].map((ev) => `${ev} ${count(ev)}`).join(', ')}`)
try {
  rmSync(root, { recursive: true, force: true })
} catch {}
console.log(JSON.stringify({ cases, edge_cases: EDGES.length, disagreements: passed ? 0 : 1, replayed: passed ? traces.length : 0, examples: passed ? [] : ['TLC refused a step'] }))
process.exit(0)
