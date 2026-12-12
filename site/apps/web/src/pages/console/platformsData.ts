import { consoleRequest, type ConsoleTarget } from './consoleClient'

export type SessionNeeds = { cookies: string[]; storage: string[] }
export type PlatformRow = { platform: string; label: string; session: SessionNeeds; accounts: number; signedIn: number; actions: number; writes: number; reads: number; things: string[] }
export type PlatformAction = { tool: string; effect: string; fills: string | null }
export type PlatformField = { name: string; type: string; required: boolean }
export type PlatformRead = { capability: string; contract: boolean; thing: string | null; identity: string[][]; fields: PlatformField[] }
export type PlatformDetail = { platform: string; label: string; session: SessionNeeds; actions: PlatformAction[]; reads: PlatformRead[] }
export type ConsolePlatforms = { schemaVersion: 1; source: 'workspace'; generatedAt: string; treg: { repo: string; commit: string }; platforms: PlatformRow[]; detail: PlatformDetail | null }

const NAME = /^[\w.:/ +-]{1,128}$/

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('consoleResponseInvalid')
  return value as Record<string, unknown>
}

function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error('consoleResponseInvalid')
  return value
}

function name(value: unknown): string {
  if (typeof value !== 'string' || !NAME.test(value)) throw new Error('consoleResponseInvalid')
  return value
}

function names(value: unknown, most: number): string[] {
  if (!Array.isArray(value) || value.length > most) throw new Error('consoleResponseInvalid')
  return value.map(name)
}

function needs(value: unknown): SessionNeeds {
  const row = record(value)
  return { cookies: names(row.cookies, 16), storage: names(row.storage, 16) }
}

function detailOf(value: unknown): PlatformDetail {
  const row = record(value)
  if (!Array.isArray(row.actions) || row.actions.length > 400 || !Array.isArray(row.reads) || row.reads.length > 400) throw new Error('consoleResponseInvalid')
  return {
    platform: name(row.platform),
    label: name(row.label),
    session: needs(row.session),
    actions: row.actions.map((item) => {
      const action = record(item)
      return { tool: name(action.tool), effect: name(action.effect), fills: action.fills === undefined ? null : name(action.fills) }
    }),
    reads: row.reads.map((item) => {
      const read = record(item)
      const fields = read.fields === undefined ? {} : record(read.fields)
      const identity = read.identity === undefined ? [] : read.identity
      if (typeof read.contract !== 'boolean' || !Array.isArray(identity) || identity.length > 16 || Object.keys(fields).length > 200) throw new Error('consoleResponseInvalid')
      return {
        capability: name(read.capability),
        contract: read.contract,
        thing: read.thing === undefined ? null : name(read.thing),
        identity: identity.map((way) => names(way, 8)),
        fields: Object.entries(fields).map(([field, spec]) => ({ name: name(field), type: name(record(spec).type), required: record(spec).required === true })),
      }
    }),
  }
}

export async function loadConsolePlatforms(target: ConsoleTarget, platform: string | null, signal?: AbortSignal): Promise<ConsolePlatforms> {
  const query = platform ? `?platform=${encodeURIComponent(platform)}` : ''
  const body = record(await consoleRequest(target, { local: `/api/console/platforms${query}`, hosted: `/console/platforms${query}` }, { signal }))
  const treg = record(body.treg)
  if (body.schemaVersion !== 1 || body.source !== 'workspace' || typeof body.generatedAt !== 'string' || !Number.isFinite(Date.parse(body.generatedAt)) || !Array.isArray(body.platforms) || body.platforms.length > 64 || typeof treg.commit !== 'string' || !/^[a-f0-9]{7,64}$/.test(treg.commit)) throw new Error('consoleResponseInvalid')
  return {
    schemaVersion: 1,
    source: 'workspace',
    generatedAt: body.generatedAt,
    treg: { repo: name(treg.repo), commit: treg.commit },
    platforms: body.platforms.map((item) => {
      const row = record(item)
      const result = { platform: name(row.platform), label: name(row.label), session: needs(row.session), accounts: count(row.accounts), signedIn: count(row.signedIn), actions: count(row.actions), writes: count(row.writes), reads: count(row.reads), things: names(row.things, 64) }
      if (result.signedIn > result.accounts || result.writes > result.actions) throw new Error('consoleResponseInvalid')
      return result
    }),
    detail: body.detail === null || body.detail === undefined ? null : detailOf(body.detail),
  }
}

export const platformPath = (platform: string) => `/console/platforms/${encodeURIComponent(platform)}`

export function needsText(session: SessionNeeds): string[] {
  return [...session.cookies, ...session.storage]
}
