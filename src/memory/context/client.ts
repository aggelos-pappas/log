import type { Database } from 'bun:sqlite'
import { timed, timedSync } from '../../observability/timing/index'
import { lastWordOf, waitingOf } from '../../inbox/lastWord/index'
import { keptUntilChange, WAITING_FINGERPRINT } from '../../storage/version/index'
import { cardFor } from '../../people/index'
import { FACT_TITLES } from '../map/types'
import { fitsSlot } from '../../people/facts/helpers/promise'
import { contextKey, contextListOf, CONTEXT_LIMIT } from '../map/helpers/relationships'
import type { ContextItem, ContextKind, RelateContext } from '../map/helpers/relationships'
import { GATHER_LIMITS } from './types'
import type { GatherAsk, GatherDeps } from './types'

const OPEN_SLOTS: ReadonlySet<string> = new Set(['promisedByOwner', 'promisedByThem', 'owes', 'owedToOwner'])

const cut = (text: string, n: number = GATHER_LIMITS.text): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat
}

const iso = (ms: number | null | undefined): string | null => (ms ? new Date(ms).toISOString() : null)

const bare = (name: string): string => name.replace(/^@/, '').toLowerCase()

const item = (kind: ContextKind, over: Partial<ContextItem> & { title: string; source: string }): ContextItem => ({ kind, text: '', who: null, where: null, platform: null, at: null, how: null, introducers: [], ...over })

export function saidByLines(handle: Database, name: string, limit: number = GATHER_LIMITS.saidBy): ContextItem[] {
  const like = `%${name.replace(/^@/, '').replace(/[!%_]/g, '!$&')}%`
  const rows = handle.prepare("SELECT c.platform AS platform, c.name AS chat, m.senderLabel AS who, m.sentAt AS at, m.text AS text FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.senderLabel LIKE ? ESCAPE '!' AND m.fromOwner = 0 AND m.text IS NOT NULL AND m.text != '' ORDER BY m.sentAt DESC LIMIT ?").all(like, limit) as { platform: string; chat: string | null; who: string | null; at: string | null; text: string }[]
  return rows.map((r) => item('message', { title: `${r.who ?? name} said`, text: cut(r.text), who: r.who ?? name, where: r.chat ?? r.platform, platform: r.platform, at: r.at, source: 'saidBy' }))
}

export function cardItems(handle: Database, name: string): ContextItem[] {
  const found = cardFor(handle, name)
  if (!found.ok) return []
  const card = found.card
  const who = card.name ?? (card.identities[0]?.handle ? `@${card.identities[0].handle}` : name)
  const platforms = card.perPlatform.map((p) => `${p.platform}: ${p.theirs} from them, ${p.ours} from you${p.groups ? `, ${p.groups} groups` : ''}`).join('; ')
  const out: ContextItem[] = [item('person', { title: who, text: cut(card.text.split('\n').find((l) => l.trim() && !l.trim().startsWith('>>>')) ?? platforms), who, where: card.chats.slice(0, 3).map((c) => c.name ?? (c.oneToOne ? `DM on ${c.platform}` : c.platform)).join(', ') || null, platform: card.identities[0]?.platform ?? null, at: iso(Math.max(0, ...card.perPlatform.map((p) => p.lastAtMs ?? 0)) || null), how: platforms || null, source: 'peopleShow' })]
  if (card.waitingOn === 'owner') out.push(item('opportunity', { title: `${who} is waiting on your reply`, text: card.last.filter((l) => !l.fromOwner).slice(-1)[0]?.text ?? '', who, platform: card.last.at(-1)?.platform ?? null, at: card.last.at(-1)?.at ?? null, how: 'waiting on you', source: 'peopleShow' }))
  for (const f of card.facts.filter((each) => fitsSlot(each.slot, each.quote || each.text))) out.push(item(OPEN_SLOTS.has(f.slot) ? 'opportunity' : 'fact', { title: FACT_TITLES[f.slot]?.(who) ?? f.slot, text: f.quote ? cut(f.quote, 200) : f.text, who, where: f.source?.platform ?? f.platform ? `on ${f.source?.platform ?? f.platform}` : null, platform: f.platform ?? f.source?.platform ?? null, at: f.validFrom || null, source: 'peopleFacts' }))
  for (const l of card.last.slice(-GATHER_LIMITS.lastLines)) out.push(item('message', { title: l.fromOwner ? `You to ${who}` : `${who} said`, text: cut(l.text), who: l.fromOwner ? 'You' : who, where: l.platform, platform: l.platform, at: l.at, source: 'peopleShow' }))
  return out
}

const waitingKept = keptUntilChange<ReturnType<typeof waitingOf>['waiting']>(WAITING_FINGERPRINT)

export function waitingItems(handle: Database, people: readonly string[] = [], limit: number = GATHER_LIMITS.waiting): ContextItem[] {
  let words
  try {
    words = waitingKept(handle, 'all', () => waitingOf(lastWordOf({}, handle)).waiting)
  } catch {
    return []
  }
  const wanted = people.map(bare)
  const kept = wanted.length ? words.filter((w) => wanted.some((p) => bare(w.with).includes(p) || p.includes(bare(w.with)))) : words
  return kept.slice(0, limit).map((w) => item('opportunity', { title: `${w.with} is waiting on your reply`, text: cut(w.lastText), who: w.with, where: w.place ?? `${w.kind} on ${w.platform}`, platform: w.platform, at: w.lastAt, how: 'waiting on you', source: 'inboxWaiting' }))
}

export async function gatherContext(handle: Database | null, ask: GatherAsk, deps: GatherDeps, relate: readonly RelateContext[] = []): Promise<{ items: ContextItem[]; relate: RelateContext[] }> {
  const people = [...new Set((ask.people ?? []).filter(Boolean))].slice(0, GATHER_LIMITS.people)
  const contexts = [...relate]
  for (const p of people) if (!contexts.some((c) => bare(c.about) === bare(p))) {
    const got = await timed('context.relate', () => deps.relate(p).catch(() => null))
    if (got) contexts.push(got)
  }
  const items: ContextItem[] = []
  for (const c of ask.conversations ?? []) items.push(item('message', { title: c.title, text: cut(c.text), who: c.who, where: c.where, platform: c.platform, at: c.at, source: 'search' }))
  items.push(...contextListOf(contexts, null, CONTEXT_LIMIT))
  if (handle) {
    for (const p of people) {
      items.push(...timedSync('context.card', () => safe(() => cardItems(handle, p))))
      items.push(...timedSync('context.saidBy', () => safe(() => saidByLines(handle, p))))
    }
    items.push(...timedSync('context.waiting', () => safe(() => waitingItems(handle, people)), { people: people.length }))
  }
  if (ask.words) for (const m of await timed('context.memories', () => deps.memories(ask.words!).catch(() => []))) items.push(item('memory', { title: m.title, text: cut(m.text), where: m.source, source: 'memorySearch', how: m.kind }))
  const known = new Map(contexts.filter((c) => c.block.view === 'person').map((c) => [bare(c.about), c.block.states.find((s) => s.current)?.label ?? null]))
  for (const i of items) if (!i.how && i.who && known.has(bare(i.who))) i.how = known.get(bare(i.who)) ?? null
  const seen = new Set<string>()
  const rank: Record<ContextKind, number> = { opportunity: 0, person: 1, message: 2, fact: 3, memory: 4, room: 5 }
  const deduped = items.filter((i) => {
    const key = contextKey(i)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { items: deduped.sort((a, b) => rank[a.kind] - rank[b.kind] || (b.at ?? '').localeCompare(a.at ?? '')).slice(0, CONTEXT_LIMIT), relate: contexts }
}

function safe<T>(read: () => T[]): T[] {
  try {
    return read()
  } catch {
    return []
  }
}
