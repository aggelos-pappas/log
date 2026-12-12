import { consoleRequest, type ConsoleTarget } from './consoleClient'
export type UsageKind = 'platformRead' | 'platformWrite' | 'decision' | 'media' | 'background' | 'control' | 'other'

export type UsageTotals = { calls: number; succeeded: number; failed: number; p50Ms: number; p95Ms: number }
export type UsageBucket = UsageTotals & { start: string }
export type UsageBreakdown = UsageTotals & { kind: UsageKind }
export type UsageCall = { id: string; time: number; kind: UsageKind; status: 'succeeded' | 'failed'; durationMs: number; name: string; detail: string | null; platform: string | null; action: { effect: string; fills: string | null } | null }

export type UsageSummary = {
  schemaVersion: 1
  source: 'workspace'
  generatedAt: string
  from: string
  to: string
  totals: UsageTotals
  buckets: UsageBucket[]
  kinds: UsageBreakdown[]
  recentCalls: UsageCall[]
}


export const usageKindLabels: Record<UsageKind, string> = {
  platformRead: 'Platform reads',
  platformWrite: 'Platform actions',
  decision: 'Decision models',
  media: 'Media',
  background: 'Background jobs',
  control: 'Workspace operations',
  other: 'Other',
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('usageResponseInvalid')
  return value as Record<string, unknown>
}

function number(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('usageResponseInvalid')
  return value
}

function date(value: unknown): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error('usageResponseInvalid')
  return new Date(value).toISOString()
}

function totals(value: unknown): UsageTotals {
  const row = record(value)
  const result = { calls: number(row.calls), succeeded: number(row.succeeded), failed: number(row.failed), p50Ms: number(row.p50Ms), p95Ms: number(row.p95Ms) }
  if (![result.calls, result.succeeded, result.failed].every(Number.isInteger) || result.succeeded + result.failed !== result.calls) throw new Error('usageResponseInvalid')
  return result
}

export async function loadUsageSummary(target: ConsoleTarget, days: number, signal?: AbortSignal): Promise<UsageSummary> {
  const body = record(await consoleRequest(target, { local: `/api/console/usage?days=${days}`, hosted: `/console/usage?days=${days}` }, { signal }))
  if (body.schemaVersion !== 1 || body.source !== 'workspace' || !Array.isArray(body.buckets) || !Array.isArray(body.kinds) || body.buckets.length > 32 || body.kinds.length > 7 || !Array.isArray(body.recentCalls) || body.recentCalls.length > 40) throw new Error('usageResponseInvalid')
  return {
    schemaVersion: 1,
    source: 'workspace',
    generatedAt: date(body.generatedAt),
    from: date(body.from),
    to: date(body.to),
    totals: totals(body.totals),
    buckets: body.buckets.map((item) => ({ start: date(record(item).start), ...totals(item) })),
    recentCalls: body.recentCalls.map((item) => {
      const row = record(item)
      if (typeof row.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(row.id) || typeof row.kind !== 'string' || !Object.prototype.hasOwnProperty.call(usageKindLabels, row.kind) || (row.status !== 'failed' && row.status !== 'succeeded')) throw new Error('usageResponseInvalid')
      const text = (value: unknown, most: number) => { if (typeof value !== 'string' || !value || value.length > most || /[<>]/.test(value)) throw new Error('usageResponseInvalid'); return value }
      const optional = (value: unknown, most: number) => (value === null || value === undefined ? null : text(value, most))
      const action = row.action === null || row.action === undefined ? null : (() => { const source = record(row.action); return { effect: text(source.effect, 32), fills: optional(source.fills, 128) } })()
      const platform = optional(row.platform, 32)
      if (platform !== null && !/^[a-z][a-zA-Z0-9]{1,31}$/.test(platform)) throw new Error('usageResponseInvalid')
      return { id: row.id, time: number(row.time), kind: row.kind as UsageKind, status: row.status, durationMs: number(row.durationMs), name: row.name === undefined ? usageKindLabels[row.kind as UsageKind] : text(row.name, 160), detail: optional(row.detail, 240), platform, action }
    }),
    kinds: body.kinds.map((item) => {
      const row = record(item)
      if (typeof row.kind !== 'string' || !Object.prototype.hasOwnProperty.call(usageKindLabels, row.kind)) throw new Error('usageResponseInvalid')
      return { kind: row.kind as UsageKind, ...totals(item) }
    }),
  }
}
