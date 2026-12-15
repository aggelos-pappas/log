import { eventTypeOf } from '../../../inbox/eventTypes/client'
import { localModelOf } from '../../../models/manifest/client'
import { MODEL_PROVIDERS } from '../types'
import type { ConsoleAction, ConsoleDatabase, ConsoleEvent, ConsoleEventPage, ModelProvider } from '../types'

const PROVIDER_LABELS: Record<Exclude<ModelProvider, 'local'>, string> = { subq: 'SubQ', jev: 'Jev' }

const NONE = { model: null, provider: null, purpose: null, action: null, about: null, by: null } as const

type LogSends = { messages: Set<string>; writes: Set<string> }

type EventRow = { seq: number; type: string; platform: string; account: string; known: number; receivedAt: string; messageKey: string | null; ownKind: string | null; ownId: string | null; tweetId: string | null; userId: string | null }

function logSendsOf(database: ConsoleDatabase, tables: Set<string>): LogSends {
  const sends: LogSends = { messages: new Set(), writes: new Set() }
  if (!tables.has('actions')) return sends
  const sent = database.prepare("SELECT platform, json_extract(detail, '$.messageId') AS id FROM actions WHERE kind = 'partSent' AND json_valid(detail)").all() as { platform: string; id: string | number | null }[]
  for (const row of sent) if (row.id !== null && row.id !== '') sends.messages.add(`${row.platform}:${row.id}`)
  const writes = database.prepare("SELECT account, detail FROM actions WHERE kind = 'logWrite' AND platform = 'twitter'").all() as { account: string; detail: string | null }[]
  for (const row of writes) {
    const write = metadata(row.detail ?? '{}')
    if (write.action === 'follow' && write.userId) sends.writes.add(`${row.account}:follow:${write.userId}`)
    else for (const id of [write.tweetId, write.target]) if (id) sends.writes.add(`${row.account}:${write.action}:${id}`)
  }
  return sends
}

function ownDoer(row: EventRow, sends: LogSends): 'you' | 'log' {
  if (row.type === 'ownMessage') return sends.messages.has(`${row.platform}:${(row.messageKey ?? '').split(':').pop()}`) ? 'log' : 'you'
  const target = row.ownKind === 'follow' ? row.userId : row.ownKind === 'like' || row.ownKind === 'repost' ? row.tweetId : row.ownId
  return target && sends.writes.has(`${row.account}:${row.ownKind}:${target}`) ? 'log' : 'you'
}

function kindOf(row: EventRow, sends: LogSends): Pick<ConsoleEvent, 'kind' | 'about' | 'by'> {
  const doc = eventTypeOf(row.type, row.platform)
  return { kind: doc.label, about: doc.about, by: doc.by === 'owner' ? ownDoer(row, sends) : doc.by }
}

function platformOf(value: string): ConsoleEvent['platform'] {
  if (value === 'x') return 'twitter'
  return ['facebook', 'twitter', 'discord', 'slack', 'instagram', 'reddit', 'linkedin', 'tiktok', 'youtube', 'fiverr', 'gmail'].includes(value) ? value : null
}

function modelOf(attrs: Record<string, unknown>): Pick<ConsoleEvent, 'model' | 'provider' | 'purpose'> | null {
  const provider = attrs.provider
  if (provider === 'subq' || provider === 'jev') return { model: PROVIDER_LABELS[provider], provider, purpose: null }
  if (provider !== 'local' || typeof attrs.model !== 'string' || !attrs.model) return null
  return { model: attrs.model, provider, purpose: localModelOf(attrs.model)?.purpose ?? null }
}

function metadata(value: string): Record<string, unknown> {
  try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {} } catch { return {} }
}

function number(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

export function projectConsoleEvents(database: ConsoleDatabase, actions: ReadonlyMap<string, ConsoleAction> = new Map()): ConsoleEventPage {
  const tables = new Set((database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('events', 'spans', 'ledger', 'actions')").all() as { name: string }[]).map((row) => row.name))
  const events: ConsoleEvent[] = []
  if (tables.has('events')) {
    const sends = logSendsOf(database, tables)
    const rows = database.prepare("SELECT seq, type, platform, account, known, receivedAt, messageKey, CASE WHEN type = 'ownActivity' AND json_valid(payload) THEN json_extract(payload, '$.kind') END AS ownKind, CASE WHEN type = 'ownActivity' AND json_valid(payload) THEN json_extract(payload, '$.id') END AS ownId, CASE WHEN type = 'ownActivity' AND json_valid(payload) THEN json_extract(payload, '$.tweetId') END AS tweetId, CASE WHEN type = 'ownActivity' AND json_valid(payload) THEN json_extract(payload, '$.userId') END AS userId FROM events ORDER BY seq DESC LIMIT 500").all() as EventRow[]
    for (const row of rows) {
      const time = Date.parse(row.receivedAt)
      if (!Number.isFinite(time)) continue
      events.push({ id: `event${row.seq}`, type: 'event', time, status: row.known ? 'recorded' : 'unknown', ...NONE, ...kindOf(row, sends), platform: platformOf(row.platform), durationMs: null, usage: null })
    }
  }
  if (tables.has('spans') && actions.size) {
    const tools = [...actions.keys()]
    const calls = database.prepare(`SELECT spanId, tool, startedAt, ms, ok FROM spans WHERE name = 'call' AND tool IN (${tools.map(() => '?').join(', ')}) ORDER BY startedAt DESC LIMIT 500`).all(...tools) as { spanId: string; tool: string; startedAt: number; ms: number; ok: number }[]
    for (const row of calls) {
      const action = actions.get(row.tool)
      if (!action || !/^[a-f0-9]+$/.test(row.spanId)) continue
      events.push({ id: `action${row.spanId}`, type: 'event', time: row.startedAt, status: row.ok ? 'succeeded' : 'failed', kind: 'Action run', model: null, provider: null, purpose: null, about: null, by: 'log', action: { tool: action.tool, effect: action.effect, fills: action.fills }, platform: action.platform, durationMs: number(row.ms), usage: null })
    }
  }
  const spans = tables.has('spans') ? database.prepare(`SELECT spanId, startedAt, ms, ok, attrs FROM spans WHERE name = 'inference' AND json_valid(attrs) AND json_extract(attrs, '$.provider') IN (${MODEL_PROVIDERS.map((provider) => `'${provider}'`).join(', ')}) ORDER BY startedAt DESC LIMIT 500`).all() as { spanId: string; startedAt: number; ms: number; ok: number; attrs: string }[] : []
  const windows: { provider: string; start: number; end: number }[] = []
  for (const row of spans) {
    const attrs = metadata(row.attrs)
    const model = modelOf(attrs)
    if (!model) continue
    const input = number(attrs.inputTokens)
    const output = number(attrs.outputTokens)
    const balance = number(attrs.balance)
    const durationMs = number(row.ms)
    windows.push({ provider: String(attrs.provider), start: row.startedAt, end: row.startedAt + (durationMs ?? 0) + 1 })
    events.push({ id: `inference${row.spanId}`, type: 'inference', time: row.startedAt, status: row.ok && attrs.answered !== false ? 'succeeded' : 'failed', kind: 'Inference call', ...model, about: null, by: 'log', action: null, platform: null, durationMs, usage: input !== null && output !== null ? { type: 'tokens', input, output } : balance !== null ? { type: 'balance', amount: balance } : null })
  }
  if (tables.has('ledger')) {
    const rows = database.prepare("SELECT seq, provider, at, outcome FROM ledger WHERE kind = 'providerAnswer' AND provider IN ('subq', 'jev') ORDER BY seq DESC LIMIT 500").all() as { seq: number; provider: string; at: string; outcome: string }[]
    for (const row of rows) {
      const time = Date.parse(row.at)
      if (!Number.isFinite(time) || windows.some((window) => window.provider === row.provider && time >= window.start && time <= window.end)) continue
      events.push({ id: `provider${row.seq}`, type: 'inference', time, status: row.outcome === 'ok' ? 'succeeded' : row.outcome === 'failed' || row.outcome === 'outOfCredit' ? 'failed' : 'unknown', kind: 'Inference call', model: row.provider === 'subq' ? 'SubQ' : 'Jev', provider: row.provider === 'subq' ? 'subq' : 'jev', purpose: null, about: null, by: 'log', action: null, platform: null, durationMs: null, usage: null })
    }
  }
  return { schemaVersion: 1, source: 'workspace', generatedAt: new Date().toISOString(), events: events.sort((left, right) => right.time - left.time).slice(0, 1000) }
}
