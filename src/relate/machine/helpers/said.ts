import type { Database } from 'bun:sqlite'
import type { Ask } from '../../graph/types'
import { currentFactsAbout } from '../../graph/helpers/memory'
import { MACHINE_LIMITS } from '../types'
import type { MachinePersonFact, MachineQuote, StageStep } from '../types'
import { stepKeyOf } from './stages'
import type { PersonSaid } from './stages'

interface Said {
  chatId: string
  at: number | null
  text: string
  sender: string | null
  fromOwner: boolean
}

const clip = (text: string, n: number): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat
}

const isoMs = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const ms = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isFinite(ms) ? ms : null
}

const hasTable = (handle: Database, name: string): boolean => Boolean(handle.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))

export interface SaidNames {
  keys: ReadonlySet<string>
  person: string
  of: (sender: string | null) => string
}

export async function namesOf(read: Ask, keys: readonly string[], person: string): Promise<SaidNames> {
  const known = new Map<string, string>()
  for (const r of await read('MATCH (i:Identity) WHERE i.key IN $keys RETURN i.key AS key, i.handle AS handle, i.name AS name', { keys: [...keys] })) known.set(String(r.key), r.handle ? `@${String(r.handle)}` : String(r.name ?? r.key))
  const held = new Set(keys)
  return { keys: held, person, of: (sender) => (sender === null ? 'someone in the chat' : held.has(sender) && person ? person : known.get(sender) ?? sender) }
}

export async function roomsOf(read: Ask, keys: readonly string[]): Promise<string[]> {
  return (await read('MATCH (i:Identity)-[:SAID|MEMBER_OF]->(r:Room) WHERE i.key IN $keys RETURN DISTINCT r.key AS room', { keys: [...keys] })).map((r) => String(r.room))
}

export function messagesIn(handle: Database | null, rooms: readonly string[], limit: number = 400): Said[] {
  if (!handle || !rooms.length || !hasTable(handle, 'messages')) return []
  const rows = handle
    .prepare("SELECT chatId, sentAtMs AS at, text, CASE WHEN senderUserId IS NULL THEN NULL ELSE senderPlatform || ':' || senderUserId END AS sender, fromOwner FROM messages WHERE chatId IN (SELECT value FROM json_each(?)) AND text IS NOT NULL AND text != '' ORDER BY sentAtMs DESC LIMIT ?")
    .all(JSON.stringify(rooms), limit) as { chatId: string; at: number | null; text: string; sender: string | null; fromOwner: number }[]
  return rows.map((r) => ({ chatId: r.chatId, at: r.at, text: r.text, sender: r.sender, fromOwner: r.fromOwner === 1 })).reverse()
}

export async function episodesIn(read: Ask, rooms: readonly string[], subjects: readonly string[]): Promise<Said[]> {
  const seen = new Map<string, Said>()
  const take = (rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      const key = String(r.key)
      if (!seen.has(key)) seen.set(key, { chatId: String(r.room ?? ''), at: isoMs(r.at), text: String(r.text ?? ''), sender: (r.sender as string | null) ?? null, fromOwner: r.fromOwner === true })
    }
  }
  const fields = 'ep.key AS key, ep.room AS room, ep.at AS at, ep.text AS text, ep.sender AS sender, ep.fromOwner AS fromOwner'
  if (rooms.length) take(await read(`MATCH (ep:Episode) WHERE ep.room IN $rooms RETURN ${fields}`, { rooms: [...rooms] }))
  if (subjects.length) take(await read(`MATCH (ep:Episode)-[:MENTIONS]->(n) WHERE n.key IN $subjects RETURN ${fields}`, { subjects: [...subjects] }))
  return [...seen.values()].filter((s) => s.text).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
}

function engagedQuotes(handle: Database | null, keys: ReadonlySet<string>, at: number): MachineQuote[] {
  if (!handle || !hasTable(handle, 'interactions')) return []
  const rows = handle.prepare("SELECT platform, actorUserId, kind, targetText FROM interactions WHERE atMs = ? AND targetText IS NOT NULL AND targetText != ''").all(at) as { platform: string; actorUserId: string; kind: string; targetText: string }[]
  return rows.filter((r) => keys.has(`${r.platform}:${r.actorUserId}`)).slice(0, 1).map((r) => ({ who: 'You', text: clip(`your post (their ${r.kind}): ${r.targetText}`, MACHINE_LIMITS.quote), at, platform: r.platform }))
}

export const quoteOf = (s: Said, names: SaidNames): MachineQuote => ({ who: s.fromOwner ? 'You' : names.of(s.sender), text: clip(s.text, MACHINE_LIMITS.quote), at: s.at, ...(s.chatId.includes(':') ? { platform: s.chatId.split(':')[0] } : {}) })

export function stepQuotes(steps: readonly StageStep[], said: readonly Said[], names: SaidNames, handle: Database | null): Map<string, MachineQuote[]> {
  const out = new Map<string, MachineQuote[]>()
  const timed = [...steps].filter((s) => s.at !== null).sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
  const mine = (s: Said, step: StageStep) => (step.by === 'you' ? s.fromOwner : !s.fromOwner && (s.sender === null || names.keys.has(s.sender)))
  timed.forEach((step, i) => {
    const at = step.at as number
    const until = timed.slice(i + 1).find((x) => (x.at ?? 0) > at)?.at ?? Number.MAX_SAFE_INTEGER
    const exact = said.find((s) => s.at === at && mine(s, step))
    const quotes: MachineQuote[] = []
    if (exact) {
      quotes.push(quoteOf(exact, names))
      for (const s of said) if (s !== exact && s.chatId === exact.chatId && (s.fromOwner || (s.sender !== null && names.keys.has(s.sender))) && (s.at ?? 0) > at && (s.at ?? 0) < until && quotes.length < MACHINE_LIMITS.quotes) quotes.push(quoteOf(s, names))
    } else {
      quotes.push(...engagedQuotes(handle, names.keys, at))
      if (!quotes.length) for (const s of said) if ((s.at ?? 0) >= at && (s.at ?? 0) < until && (s.fromOwner || s.sender === null || names.keys.has(s.sender)) && quotes.length < MACHINE_LIMITS.quotes) quotes.push(quoteOf(s, names))
    }
    if (quotes.length) out.set(stepKeyOf(step), quotes)
  })
  return out
}

export async function factsFor(read: Ask, keys: readonly string[], personId: string | null | undefined): Promise<MachinePersonFact[]> {
  const rows = await currentFactsAbout(read, keys, personId)
  return rows.slice(0, MACHINE_LIMITS.stateFacts).map((f) => ({ slot: f.slot, text: clip(f.text, MACHINE_LIMITS.quote), quote: clip(f.quote ?? 'no source line in the graph', MACHINE_LIMITS.quote), at: f.validFrom || 'unknown' }))
}

export async function personSaid(read: Ask, handle: Database | null, keys: readonly string[], personId: string | null | undefined, person: string, steps: readonly StageStep[]): Promise<PersonSaid> {
  const names = await namesOf(read, keys, person)
  const rooms = await roomsOf(read, keys)
  const fromDb = messagesIn(handle, rooms)
  const said = fromDb.length ? fromDb : await episodesIn(read, rooms, [...keys, ...(personId ? [`person:${personId}`] : [])])
  const quotes = stepQuotes(steps, said, names, handle)
  const facts = await factsFor(read, keys, personId)
  return { quotes: (step) => quotes.get(stepKeyOf(step)) ?? [], facts }
}
