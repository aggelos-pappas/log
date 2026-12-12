import { db } from '../../inbox/store/index'
import { schemaActionIndex } from '../../platformKit/schema/index'
import type { UsageBreakdown, UsageBucket, UsageCall, UsageKind, UsageSummary, UsageTotals } from './types'

const dayMs = 86400000
export const RECENT_CALLS = 40
export type CallRow = { spanId?: string; tool: string; startedAt: number; ms: number; ok: number }
type Accumulator = { calls: number; failed: number; durations: number[] }
export type CallActions = ReadonlyMap<string, { platform: string; effect: string; fills: string | null }>

const HARNESS_NAMES: Record<string, string> = { claudeCode: 'Claude Code', codex: 'Codex', cursor: 'Cursor', hermes: 'Hermes', opencode: 'OpenCode', antigravity: 'Antigravity' }

const HOOK_WHEN: Record<string, string> = { PreToolUse: 'Before a tool call', PostToolUse: 'After a tool call', UserPromptSubmit: 'When you send a prompt', Stop: 'When the AI client finishes a turn', SessionStart: 'When a session starts' }

const HOOK_DOES: Record<string, string> = { hookEvent: 'adds what changed (inbox, queue, live X) to the AI client', hookEventProcess: 'adds what changed (inbox, queue, live X) to the AI client, in its own process', handRolled: 'checks for log data read by hand instead of through log', router: 'picks the log play that fits the prompt', routeService: 'asks the warm router for the play that fits the prompt', names: 'finds the people named in the prompt' }

export function describeCall(tool: string, actions: CallActions = new Map()): Pick<UsageCall, 'name' | 'detail' | 'platform' | 'action'> {
  const action = actions.get(tool)
  if (action) return { name: tool, detail: null, platform: action.platform, action: { effect: action.effect, fills: action.fills } }
  const hook = /^hook:([A-Za-z]+):([A-Za-z]+)(?::([A-Za-z]+))?$/.exec(tool)
  if (hook) return { name: `${hook[1]} hook`, detail: `${HOOK_WHEN[hook[1]] ?? hook[1]}: ${HOOK_DOES[hook[2]] ?? `log's ${hook[2]} step`}${hook[3] ? `, in ${HARNESS_NAMES[hook[3]] ?? hook[3]}` : ''}`, platform: null, action: null }
  const turn = /^turn:([A-Za-z]+)$/.exec(tool)
  if (turn) return { name: 'AI client turn', detail: `One turn in ${HARNESS_NAMES[turn[1]] ?? turn[1]}`, platform: null, action: null }
  if (/^cli\s+/.test(tool)) return { name: `log ${tool.replace(/^cli\s+/, '')}`, detail: 'A log command run in the terminal', platform: null, action: null }
  return { name: tool, detail: null, platform: null, action: null }
}

function kindOf(tool: string): UsageKind {
  const words = tool.replace(/^cli\s+/, '').split(/\s+/)
  const name = (words[0] ?? '').toLowerCase()
  if (/^(voice|subq|jev|typesafe)/.test(name)) return 'decision'
  if (/^(media|memelord|clone|transcribe)/.test(name)) return 'media'
  if (/^(hook:|job|.*watch)/.test(name)) return 'background'
  if (/^(twitter|facebook|discord|slack|instagram|reddit|linkedin)/.test(name)) {
    const action = name.replace(/^(twitter|facebook|discord|slack|instagram|reddit|linkedin)/, '') || (words[1] ?? '').toLowerCase()
    if (/^(send|post|reply|react|like|vote|follow|unfollow|delete|edit|join|leave|openchat)(live)?$/.test(action)) return 'platformWrite'
    if (/^(read|list|search|inspect|status|profile|followers|follows|messages|chats|inbox|feed|thread|history|notifications)/.test(action)) return 'platformRead'
    return 'other'
  }
  if (/^(getguide|log|get|search|timing|governor|inbox|account|balance|runs|storage|treg)/.test(name)) return 'control'
  return 'other'
}

function empty(): Accumulator {
  return { calls: 0, failed: 0, durations: [] }
}

function add(group: Accumulator, row: CallRow) {
  group.calls += 1
  group.failed += row.ok === 0 ? 1 : 0
  group.durations.push(Math.max(0, row.ms))
}

function summarize(group: Accumulator): UsageTotals {
  const sorted = group.durations.sort((left, right) => left - right)
  const percentile = (fraction: number) => Math.round(sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0)
  return { calls: group.calls, succeeded: group.calls - group.failed, failed: group.failed, p50Ms: percentile(0.5), p95Ms: percentile(0.95) }
}

function checkRange(fromMs: number, toMs: number) {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs >= toMs || toMs - fromMs > dayMs * 31) throw new Error('usageRangeInvalid')
}

export function readUsageSummary(fromMs: number, toMs = Date.now(), actions: CallActions = schemaActionIndex()): UsageSummary {
  checkRange(fromMs, toMs)
  const rows = db().prepare("SELECT spanId, tool, startedAt, ms, ok FROM spans WHERE parentId IS NULL AND name = 'call' AND startedAt >= ? AND startedAt < ? ORDER BY startedAt").all(fromMs, toMs) as CallRow[]
  return summarizeUsage(rows, fromMs, toMs, actions)
}

export function summarizeUsage(rows: readonly CallRow[], fromMs: number, toMs: number, actions: CallActions = new Map()): UsageSummary {
  checkRange(fromMs, toMs)
  const totals = empty()
  const days = new Map<number, Accumulator>()
  const kinds = new Map<UsageKind, Accumulator>()
  for (let day = Math.floor(fromMs / dayMs) * dayMs; day < toMs; day += dayMs) days.set(day, empty())
  for (const row of rows) {
    const kind = kindOf(row.tool)
    const category = kinds.get(kind) ?? empty()
    kinds.set(kind, category)
    const day = days.get(Math.floor(row.startedAt / dayMs) * dayMs)
    add(totals, row)
    add(category, row)
    if (day) add(day, row)
  }
  const buckets: UsageBucket[] = [...days].map(([start, group]) => ({ start: new Date(start).toISOString(), ...summarize(group) }))
  const breakdown: UsageBreakdown[] = [...kinds].map(([kind, group]) => ({ kind, ...summarize(group) })).sort((left, right) => right.calls - left.calls)
  return { schemaVersion: 1, source: 'workspace', generatedAt: new Date().toISOString(), from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString(), totals: summarize(totals), buckets, kinds: breakdown, recentCalls: rows.slice(-RECENT_CALLS).reverse().map((row): UsageCall => ({ id: String(row.spanId ?? row.startedAt), time: row.startedAt, kind: kindOf(row.tool), status: row.ok === 0 ? 'failed' : 'succeeded', durationMs: Math.max(0, row.ms), ...describeCall(row.tool, actions) })) }
}
