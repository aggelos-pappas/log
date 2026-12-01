import type { Database } from 'bun:sqlite'
import { descriptionProblem, insertEventRow, personDescribedEvent } from '../../storage/platform/index'
import { BIO_MAX_CHARS, DEFAULT_LIMIT, UNKNOWN_ROLE } from './types'
import type { DescribeSubject, DescriberConfig, DescriptionInput, DescriptionRow, LabelledOptions } from './types'

interface StoredDescription {
  platform: string
  subject: string
  userId: string | null
  handle: string | null
  role: string
  extracted: string
  evidence: string | null
  source: string
  score: number
  describedBy: string
  configHash: string
  inputHash: string
  describedAt: string
}

const clean = (bio: string): string => bio.replace(/\s+/g, ' ').trim().slice(0, BIO_MAX_CHARS)

export function biosToDescribe(handle: Database, options: { limit?: number; who?: { platform: string; userId: string }[] } = {}): DescribeSubject[] {
  const limit = options.limit ?? DEFAULT_LIMIT
  const out: DescribeSubject[] = []
  const seen = new Set<string>()
  const profiles = handle.prepare("SELECT p.platform AS platform, p.userId AS userId, i.handle AS handle, p.bio AS bio FROM identityProfiles p LEFT JOIN identities i ON i.platform = p.platform AND i.userId = p.userId WHERE p.bio IS NOT NULL AND trim(p.bio) != '' ORDER BY p.fetchedAt DESC").all() as { platform: string; userId: string; handle: string | null; bio: string }[]
  const wanted = options.who ? new Set(options.who.map((w) => `${w.platform}:${w.userId}`)) : null
  for (const p of profiles) {
    const key = `${p.platform}:${p.userId}`
    if (wanted && !wanted.has(key)) continue
    seen.add(key)
    if (p.handle) seen.add(`${p.platform}:@${p.handle.toLowerCase()}`)
    out.push({ platform: p.platform, subject: p.userId, userId: p.userId, handle: p.handle, bio: clean(p.bio), source: 'bio' })
  }
  const network = handle.prepare("SELECT n.handleLower AS handleLower, n.handle AS handle, n.bio AS bio, (SELECT i.userId FROM identities i WHERE i.platform = 'twitter' AND lower(i.handle) = n.handleLower LIMIT 1) AS userId FROM networkPeople n WHERE n.bio IS NOT NULL AND trim(n.bio) != '' ORDER BY COALESCE(n.rank, 1e9), n.handleLower").all() as { handleLower: string; handle: string; bio: string; userId: string | null }[]
  for (const n of network) {
    if (n.userId && seen.has(`twitter:${n.userId}`)) continue
    if (seen.has(`twitter:@${n.handleLower}`)) continue
    if (wanted && !(n.userId && wanted.has(`twitter:${n.userId}`))) continue
    seen.add(`twitter:@${n.handleLower}`)
    out.push({ platform: 'twitter', subject: n.userId ?? `@${n.handleLower}`, userId: n.userId, handle: n.handle, bio: clean(n.bio), source: 'bio' })
  }
  return out.slice(0, Math.max(limit, 0) || out.length)
}

export function describedAlready(handle: Database, subject: Pick<DescribeSubject, 'platform' | 'subject'>): { inputHash: string; configHash: string } | null {
  return (handle.prepare('SELECT inputHash, configHash FROM personDescriptions WHERE platform = ? AND subject = ?').get(subject.platform, subject.subject) as { inputHash: string; configHash: string } | null) ?? null
}

export function recordDescription(handle: Database, input: DescriptionInput, now: Date = new Date()): { ok: true; fresh: boolean } | { ok: false; problem: string } {
  const problem = descriptionProblem(input)
  if (problem) return { ok: false, problem }
  const inserted = insertEventRow(handle, personDescribedEvent(input, now.toISOString()), now)
  return { ok: true, fresh: Boolean(inserted) }
}

const personOf = (handle: Database, row: Pick<StoredDescription, 'platform' | 'userId'>): string | null => (row.userId ? ((handle.prepare('SELECT personId FROM identityLinks WHERE platform = ? AND userId = ? AND revokedAt IS NULL').get(row.platform, row.userId) as { personId: string } | null)?.personId ?? null) : null)

function rowOf(handle: Database, stored: StoredDescription, configHash: string): DescriptionRow {
  let extracted: Record<string, string> = {}
  try {
    extracted = JSON.parse(stored.extracted) as Record<string, string>
  } catch {}
  return { ...stored, source: 'bio', extracted, personId: personOf(handle, stored), stale: stored.configHash !== configHash }
}

export function descriptionsOf(handle: Database, identities: readonly { platform: string; userId: string; handle?: string | null }[], configHash: string): DescriptionRow[] {
  const rows: DescriptionRow[] = []
  for (const i of identities) {
    const found = handle.prepare('SELECT * FROM personDescriptions WHERE platform = ? AND (userId = ? OR subject = ?)').all(i.platform, i.userId, i.handle ? `@${i.handle.toLowerCase()}` : '') as StoredDescription[]
    rows.push(...found.map((f) => rowOf(handle, f, configHash)))
  }
  return rows
}

export function labelsWanted(config: DescriberConfig, options: LabelledOptions): { ok: true; labels: string[] } | { ok: false; problem: string } {
  if (options.group) {
    const group = config.groups[options.group]
    if (!group) return { ok: false, problem: `no group ${options.group} in the describer config; groups: ${Object.keys(config.groups).join(', ') || 'none'}` }
    return { ok: true, labels: group }
  }
  if (options.labels?.length) {
    const unknown = options.labels.filter((l) => l !== UNKNOWN_ROLE && !(l in config.labels))
    return unknown.length ? { ok: false, problem: `not a label in the describer config: ${unknown.join(', ')}` } : { ok: true, labels: options.labels }
  }
  return { ok: true, labels: Object.keys(config.labels) }
}

const FOLLOWS = "(EXISTS (SELECT 1 FROM networkRings r WHERE r.platform = d.platform AND r.userId = d.userId AND r.follows = 1) OR EXISTS (SELECT 1 FROM networkPeople n WHERE d.platform = 'twitter' AND n.handleLower = lower(COALESCE(d.handle, '')) AND n.followsOwner = 1))"

const MESSAGED = "(d.userId IS NOT NULL AND (EXISTS (SELECT 1 FROM messages m WHERE m.senderPlatform = d.platform AND m.senderUserId = d.userId) OR EXISTS (SELECT 1 FROM memberships s JOIN chats c ON c.chatId = s.roomId WHERE s.platform = d.platform AND s.userId = d.userId AND c.kind = 'dm') OR EXISTS (SELECT 1 FROM chats c WHERE c.platform = d.platform AND c.kind = 'dm' AND c.conversationId LIKE '%' || d.userId || '%')))"

export function labelledPeople(handle: Database, labels: readonly string[], configHash: string, options: LabelledOptions = {}): DescriptionRow[] {
  if (!labels.length) return []
  const where = [`d.role IN (${labels.map(() => '?').join(', ')})`]
  if (!options.includeStale) where.push('d.configHash = ?')
  if (options.followsMe) where.push(FOLLOWS)
  if (options.notMessaged) where.push(`NOT ${MESSAGED}`)
  const sql = `SELECT d.* FROM personDescriptions d WHERE ${where.join(' AND ')} ORDER BY d.score DESC, d.describedAt DESC LIMIT ?`
  const rows = handle.prepare(sql).all(...labels, ...(options.includeStale ? [] : [configHash]), options.limit ?? 50) as StoredDescription[]
  return rows.map((r) => rowOf(handle, r, configHash))
}

export function describedCounts(handle: Database, configHash: string): { total: number; current: number; stale: number; byRole: Record<string, number> } {
  const rows = handle.prepare('SELECT role, configHash = ? AS current, COUNT(*) AS n FROM personDescriptions GROUP BY role, configHash = ?').all(configHash, configHash) as { role: string; current: number; n: number }[]
  const byRole: Record<string, number> = {}
  let current = 0
  let stale = 0
  for (const r of rows) {
    if (r.current) {
      current += r.n
      byRole[r.role] = (byRole[r.role] ?? 0) + r.n
    } else stale += r.n
  }
  return { total: current + stale, current, stale, byRole }
}

export function descriptionLine(row: DescriptionRow): string {
  const who = row.handle ? `${row.platform}:@${row.handle}` : `${row.platform}:${row.subject}`
  const named = Object.entries(row.extracted).map(([k, v]) => `${k} ${v}`).join(', ')
  return `${who}: ${row.role} (${row.score.toFixed(2)}, ${row.describedBy.split('@')[0]}${row.stale ? ', stale' : ''})${named ? ` · ${named}` : ''}${row.evidence ? `\n    "${row.evidence.slice(0, 140)}"` : ''}`
}
