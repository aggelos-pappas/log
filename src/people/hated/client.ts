import type { Database } from 'bun:sqlite'
import { insertEventRow, personHatedEvent, personUnhatedEvent } from '../../storage/platform/index'
import { infoOf } from '../helpers/identity'
import type { IdentityInfo } from '../types'
import { HATED_BLOCKS, HATED_REASON_CHARS } from './types'
import type { HateResult, HateTarget, HatedCardsResult, HatedMark, HatedPerson, HatedRow } from './types'

const ROW_COLUMNS = 'platform, userId, personId, reason, addedBy, addedAt'

const WHOLE_PERSON_SQL = `
SELECT platform, userId FROM hatedPeople
UNION
SELECT l.platform, l.userId FROM identityLinks l
WHERE l.revokedAt IS NULL AND l.personId IN (
  SELECT k.personId FROM identityLinks k JOIN hatedPeople h ON h.platform = k.platform AND h.userId = k.userId WHERE k.revokedAt IS NULL
)`

export const hatedKeyOf = (platform: string, userId: string): string => `${platform}\u0000${userId.replace(/^@/, '').toLowerCase()}`

const cleanReason = (reason: string | null | undefined): string | null => {
  const text = (reason ?? '').replace(/\s+/g, ' ').trim().slice(0, HATED_REASON_CHARS)
  return text || null
}

function rowOf(handle: Database, identity: { platform: string; userId: string }): HatedRow | null {
  return handle.prepare(`SELECT ${ROW_COLUMNS} FROM hatedPeople WHERE platform = ? AND userId = ?`).get(identity.platform, identity.userId) as HatedRow | null
}

export function hatedRows(handle: Database): HatedRow[] {
  try {
    return handle.prepare(`SELECT ${ROW_COLUMNS} FROM hatedPeople ORDER BY addedAt DESC, platform, userId`).all() as HatedRow[]
  } catch {
    return []
  }
}

export function hatedKeys(handle: Database): Set<string> {
  try {
    const rows = handle.prepare(WHOLE_PERSON_SQL).all() as { platform: string; userId: string }[]
    return new Set(rows.map((r) => hatedKeyOf(r.platform, r.userId)))
  } catch {
    return new Set()
  }
}

export function hatedMarkOf(handle: Database, personId: string | null, identities: readonly { platform: string; userId: string }[]): HatedMark | null {
  const wanted = new Set(identities.map((i) => hatedKeyOf(i.platform, i.userId)))
  const rows = hatedRows(handle).filter((r) => wanted.has(hatedKeyOf(r.platform, r.userId)) || (personId !== null && r.personId === personId))
  if (!rows.length) return null
  const oldest = rows.reduce((a, b) => (a.addedAt <= b.addedAt ? a : b))
  return { reason: rows.find((r) => r.reason)?.reason ?? null, addedAt: oldest.addedAt }
}

export function hatedPeople(handle: Database): HatedPerson[] {
  const people = new Map<string, HatedPerson>()
  for (const row of hatedRows(handle)) {
    const identity = infoOf(handle, row)
    const personId = identity.personId ?? row.personId
    const key = personId ?? hatedKeyOf(row.platform, row.userId)
    const held = people.get(key)
    if (held) {
      held.identities.push(identity)
      held.reason = held.reason ?? row.reason
      if (row.addedAt < held.addedAt) held.addedAt = row.addedAt
      continue
    }
    const name = personId ? ((handle.prepare('SELECT name FROM persons WHERE personId = ?').get(personId) as { name: string | null } | null)?.name ?? null) : null
    people.set(key, { personId, name: name ?? identity.name, reason: row.reason, addedBy: row.addedBy, addedAt: row.addedAt, identities: [identity] })
  }
  return [...people.values()]
}

export function hatePerson(handle: Database, who: HateTarget, by: string, options: { reason?: string | null; now?: Date } = {}): HateResult {
  const now = options.now ?? new Date()
  const reason = cleanReason(options.reason)
  return handle.transaction((): HateResult => {
    const changed: IdentityInfo[] = []
    const already: IdentityInfo[] = []
    for (const identity of who.identities) {
      const held = rowOf(handle, identity)
      if (held && (!reason || held.reason === reason)) {
        already.push(identity)
        continue
      }
      insertEventRow(handle, personHatedEvent(identity, who.personId, reason, by, now.toISOString()), now)
      changed.push(identity)
    }
    return { personId: who.personId, changed, already }
  }).immediate()
}

export function unhatePerson(handle: Database, who: HateTarget, by: string, now: Date = new Date()): HateResult {
  return handle.transaction((): HateResult => {
    const sameIdentity = (a: { platform: string; userId: string }, b: { platform: string; userId: string }): boolean => hatedKeyOf(a.platform, a.userId) === hatedKeyOf(b.platform, b.userId)
    const theirs = who.personId ? hatedRows(handle).filter((r) => r.personId === who.personId).map((r) => infoOf(handle, r)) : []
    const targets = [...who.identities, ...theirs.filter((t) => !who.identities.some((i) => sameIdentity(i, t)))]
    const changed: IdentityInfo[] = []
    const already: IdentityInfo[] = []
    for (const identity of targets) {
      if (!rowOf(handle, identity)) {
        already.push(identity)
        continue
      }
      insertEventRow(handle, personUnhatedEvent(identity, who.personId, by, now.toISOString()), now)
      changed.push(identity)
    }
    return { personId: who.personId, changed, already }
  }).immediate()
}

const nameKey = (value: unknown): string => (typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : '')

export function hatedNames(handle: Database): Set<string> {
  const names = new Set<string>()
  for (const person of hatedPeople(handle)) {
    for (const value of [person.name, ...person.identities.flatMap((i) => [i.handle, i.name])]) {
      const key = nameKey(value)
      if (key) names.add(key)
    }
  }
  return names
}

export function withoutHatedCards(blocks: readonly unknown[], names: ReadonlySet<string>): HatedCardsResult {
  if (!names.size) return { blocks: [...blocks], dropped: [] }
  const dropped: HatedCardsResult['dropped'] = []
  const out = blocks.flatMap((raw, i) => {
    const block = raw as { type?: unknown; cards?: unknown } | null
    if (!block || typeof block.type !== 'string' || !HATED_BLOCKS.includes(block.type) || !Array.isArray(block.cards)) return [raw]
    const kept = block.cards.filter((card, j) => {
      const name = (card as { name?: unknown } | null)?.name
      if (!names.has(nameKey(name))) return true
      dropped.push({ path: `${i}.cards.${j}`, why: `${String(name)} is on the hate list, so they are left out of reach-outs` })
      return false
    })
    return kept.length ? [{ ...block, cards: kept }] : []
  })
  return { blocks: out, dropped }
}
