import { consoleRequest, type ConsoleTarget } from './consoleClient'
export type ConsoleEvent = {
  id: string
  type: 'event' | 'inference'
  time: number
  status: 'recorded' | 'succeeded' | 'failed' | 'unknown'
  kind: string
  model: string | null
  provider: 'subq' | 'jev' | 'local' | null
  purpose: string | null
  about: string | null
  by: 'you' | 'log' | 'them' | null
  action: { tool: string; effect: string; fills: string | null } | null
  platform: string | null
  durationMs: number | null
  usage: { type: 'tokens'; input: number; output: number } | { type: 'balance'; amount: number } | null
}

type ConsoleEventPage = { schemaVersion: 1; source: 'workspace'; generatedAt: string; events: ConsoleEvent[] }


const KIND = /^[\w ,'()-]{1,60}$/

const providers = new Set(['subq', 'jev', 'local'])

const NAME = /^[\w.:/@+ -]{1,160}$/

function text(value: unknown, pattern: RegExp = NAME): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error('consoleResponseInvalid')
  return value
}

function optional<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null || value === undefined ? null : read(value)
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('consoleResponseInvalid')
  return value as Record<string, unknown>
}

function numeric(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('consoleResponseInvalid')
  return value
}

export async function loadConsoleEvents(target: ConsoleTarget, signal?: AbortSignal): Promise<ConsoleEventPage> {
  const body = record(await consoleRequest(target, { local: '/api/console/events?pageSize=1000', hosted: '/console/events' }, { signal }))
  if (body.schemaVersion !== 1 || body.source !== 'workspace' || !Array.isArray(body.events) || body.events.length > 1000 || typeof body.generatedAt !== 'string' || !Number.isFinite(Date.parse(body.generatedAt))) throw new Error('consoleResponseInvalid')
  const events = body.events.map((value): ConsoleEvent => {
    const row = record(value)
    if (typeof row.id !== 'string' || !/^(event\d+|provider\d+|inference[a-f0-9]+|action[a-f0-9]+)$/.test(row.id) || (row.type !== 'event' && row.type !== 'inference') || !['recorded', 'succeeded', 'failed', 'unknown'].includes(String(row.status)) || typeof row.kind !== 'string' || !KIND.test(row.kind)) throw new Error('consoleResponseInvalid')
    const model = optional(row.model, (value) => text(value))
    const provider = optional(row.provider, (value) => { if (typeof value !== 'string' || !providers.has(value)) throw new Error('consoleResponseInvalid'); return value as NonNullable<ConsoleEvent['provider']> }) ?? (model === 'SubQ' ? 'subq' : model === 'Jev' ? 'jev' : null)
    const purpose = optional(row.purpose, (value) => text(value, /^[^<>]{1,240}$/))
    const about = optional(row.about, (value) => text(value, /^[^<>]{1,400}$/))
    const by = optional(row.by, (value) => { if (value !== 'you' && value !== 'log' && value !== 'them') throw new Error('consoleResponseInvalid'); return value as NonNullable<ConsoleEvent['by']> })
    const action = optional(row.action, (value) => { const source = record(value); return { tool: text(source.tool), effect: text(source.effect), fills: optional(source.fills, (fills) => text(fills)) } })
    if ((row.type === 'event' && model !== null) || (row.type === 'inference' && (model === null || provider === null)) || (row.kind === 'Action run') !== (action !== null)) throw new Error('consoleResponseInvalid')
    if (row.platform !== null && (typeof row.platform !== 'string' || !/^[a-z][a-zA-Z0-9]{1,31}$/.test(row.platform))) throw new Error('consoleResponseInvalid')
    let usage: ConsoleEvent['usage'] = null
    if (row.usage !== null) {
      const source = record(row.usage)
      if (source.type === 'tokens') usage = { type: 'tokens', input: numeric(source.input), output: numeric(source.output) }
      else if (source.type === 'balance') usage = { type: 'balance', amount: numeric(source.amount) }
      else throw new Error('consoleResponseInvalid')
    }
    return { id: row.id, type: row.type, time: numeric(row.time), status: row.status as ConsoleEvent['status'], kind: row.kind, model, provider, purpose, about, by, action, platform: row.platform as ConsoleEvent['platform'], durationMs: row.durationMs === null ? null : numeric(row.durationMs), usage }
  })
  return { schemaVersion: 1, source: 'workspace', generatedAt: body.generatedAt, events }
}

const PLATFORM_LABELS: Record<string, string> = { facebook: 'Facebook', twitter: 'X', discord: 'Discord', slack: 'Slack', instagram: 'Instagram', reddit: 'Reddit', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', fiverr: 'Fiverr', gmail: 'Gmail' }
export const platformLabel = (platform: string) => PLATFORM_LABELS[platform] ?? platform

export const EFFECT_TEXT: Record<string, string> = { read: 'Reads from the account', write: 'Changes something on the account', delete: 'Deletes from the account', browser: 'Drives the account in its browser', spend: 'Spends credit' }
export const effectText = (effect: string) => EFFECT_TEXT[effect] ?? effect
export const actionText = (action: NonNullable<ConsoleEvent['action']>) => action.fills ? `${effectText(action.effect)}: ${action.fills}` : effectText(action.effect)
export const modelLabel = (event: ConsoleEvent) => event.provider === 'local' ? `Local model${event.purpose ? `: ${event.purpose}` : ''}` : event.model ?? ''

export const eventTime = (time: number) => new Date(time).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC' })
export const BY_TEXT: Record<NonNullable<ConsoleEvent['by']>, string> = { you: 'You, by hand', log: 'log', them: 'Someone else' }

export const eventDuration = (ms: number | null) => ms === null ? '—' : `${(ms / 1000).toFixed(2)} s`
