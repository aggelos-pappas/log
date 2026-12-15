import type { MachineQuote, MachineState, StateMachineBlock } from '../../../relate/machine/types'
import { FACT_TITLES, FACT_TOPICS, LOG_MAP_LIMITS, OWNER_SLOTS } from '../types'
import { fitsSlot } from '../../../people/facts/helpers/promise'
import type { LogMap, LogMapItem, LogMapLine } from '../types'

export const RELATE_SOURCE = 'Relate graph'

export const RELATE_CONTEXT_PEOPLE = 3

const APP_NAMES: Readonly<Record<string, string>> = { twitter: 'X', discord: 'Discord', instagram: 'Instagram', slack: 'Slack', reddit: 'Reddit', facebook: 'Facebook', linkedin: 'LinkedIn', telegram: 'Telegram', gmail: 'Gmail' }

const cut = (text: string, n: number): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat
}

const iso = (ms: number | null | undefined): string | null => (ms ? new Date(ms).toISOString() : null)

const appOf = (platform: string | null | undefined): string => (platform ? APP_NAMES[platform] ?? platform : 'log')

const lineOf = (q: MachineQuote): LogMapLine => ({ who: q.who === 'You' ? null : q.who, mine: q.who === 'You', text: q.text, at: iso(q.at), avatar: null, ...(q.platform ? { platform: q.platform } : {}) })

const isoDay = (at: string): string => at.slice(0, 10)

export interface RelateContext {
  about: string
  block: StateMachineBlock
}

export interface RelateItems {
  items: LogMapItem[]
  groups: { title: string; summary: string; topics: string[] }[]
}

function detailsOf(state: MachineState): string {
  return (state.details ?? []).map((d) => `${d.label}: ${d.value}`).join(' · ')
}

function factItemsOf(state: MachineState, person: string, topic: string, seen: Set<string>): LogMapItem[] {
  return (state.facts ?? []).filter((f) => fitsSlot(f.slot, /^no source line/.test(f.quote) ? f.text : f.quote)).flatMap((f) => {
    const id = `relateFact:${person}:${f.slot}:${f.text}`
    if (seen.has(id)) return []
    seen.add(id)
    const quote = /^no source line/.test(f.quote) ? [] : [{ who: OWNER_SLOTS.has(f.slot) ? null : person, mine: OWNER_SLOTS.has(f.slot), text: f.quote, at: /^\d{4}-/.test(f.at) ? f.at : null, avatar: null }]
    return [{ id, kind: 'fact' as const, title: cut(FACT_TITLES[f.slot]?.(person) ?? `${FACT_TOPICS[f.slot] ?? 'Fact'}: ${person}`, LOG_MAP_LIMITS.title), preview: cut(f.text, LOG_MAP_LIMITS.preview), body: cut(`${f.text}. From: "${f.quote}" (${isoDay(f.at)})`, LOG_MAP_LIMITS.body), at: /^\d{4}-/.test(f.at) ? f.at : null, topic, slot: f.slot, app: appOf(state.platform), person, ring: null, source: RELATE_SOURCE, mine: OWNER_SLOTS.has(f.slot), lines: quote, avatar: null }]
  })
}

export function relateItemsOf(contexts: readonly RelateContext[]): RelateItems {
  const items: LogMapItem[] = []
  const groups: RelateItems['groups'] = []
  const used = new Set<string>()
  const topicName = (title: string): string => {
    let name = cut(title, LOG_MAP_LIMITS.title)
    for (let n = 2; used.has(name); n++) name = `${cut(title, LOG_MAP_LIMITS.title - 4)} (${n})`
    used.add(name)
    return name
  }
  const seenFacts = new Set<string>()
  for (const { about, block } of contexts) {
    const topics: string[] = []
    const person = block.view === 'person' ? about : null
    const steps = topicName(block.view === 'person' ? `With ${about}: the steps` : block.view === 'room' || block.view === 'server' ? `Around ${about}` : block.view === 'cypher' ? 'The query' : `${about}`)
    const facts = topicName(`What log knows about ${about}`)
    const moves = topicName(block.view === 'person' ? `With ${about}: next and the way here` : `Connections ${block.view === 'cypher' ? 'in the query' : `around ${about}`}`)
    const shownStates = block.states.filter((s) => block.view !== 'person' || (s.visited && (s.current || Boolean(s.quotes?.length) || Boolean(s.facts?.length) || Boolean(s.people?.length))))
    for (const state of shownStates) {
      const lines = (state.quotes ?? []).map(lineOf)
      const who = state.kind === 'Identity' ? state.label : person
      const head = state.platform && block.view === 'person' ? `${appOf(state.platform)}: ${state.label}` : state.label
      items.push({ id: `relate:${block.view}:${about}:${state.id}`, kind: lines.length ? 'chat' : 'note', title: cut(`${state.current ? 'Now · ' : ''}${head}`, LOG_MAP_LIMITS.title), preview: cut(state.explain ?? state.note ?? '', LOG_MAP_LIMITS.preview), body: cut([state.explain, state.note, detailsOf(state)].filter(Boolean).join(' · '), LOG_MAP_LIMITS.body), at: iso(state.at), topic: steps, app: appOf(state.platform), person: who, ring: null, source: RELATE_SOURCE, mine: false, lines, avatar: null })
      items.push(...factItemsOf(state, who ?? about, facts, seenFacts))
      for (const p of state.people ?? []) {
        const handle = `@${p.handle.replace(/^@/, '')}`
        const fact = p.facts?.[0]
        items.push({ id: `relatePerson:${about}:${state.id}:${p.key}`, kind: 'chat', title: cut(`${handle} · ${state.label}`, LOG_MAP_LIMITS.title), preview: cut(fact ? `${fact.slot}: ${fact.text}` : p.next ? `next: ${p.next}${p.tool ? ` with ${p.tool}` : ''}` : state.label, LOG_MAP_LIMITS.preview), body: cut([p.next ? `next: ${p.next}` : '', ...(p.facts ?? []).map((f) => `${f.slot}: ${f.text}`)].filter(Boolean).join(' · '), LOG_MAP_LIMITS.body), at: iso(p.at), topic: steps, app: appOf(p.platform), person: handle, ring: null, source: RELATE_SOURCE, mine: false, lines: (p.facts ?? []).map((f) => ({ who: handle, mine: false, text: f.quote, at: /^\d{4}-/.test(f.at) ? f.at : null, avatar: null })), avatar: null })
      }
    }
    for (const t of block.transitions.filter((x) => x.taken || x.next || typeof x.count === 'number')) {
      const from = block.states.find((s) => s.id === t.from)?.label ?? t.from
      const to = block.states.find((s) => s.id === t.to)?.label ?? t.to
      const text = `${t.next ? 'Next: ' : ''}${t.event}${t.tool ? ` with ${t.tool}` : ''}`
      items.push({ id: `relateMove:${block.view}:${about}:${t.id}`, kind: 'note', title: cut(text, LOG_MAP_LIMITS.title), preview: cut(`${from} → ${to}${t.note ? ` · ${t.note}` : ''}`, LOG_MAP_LIMITS.preview), body: cut(`${from} → ${to}${t.at ? ` on ${iso(t.at)!.slice(0, 10)}` : ''}${t.note ? `. ${t.note}` : ''}${typeof t.count === 'number' ? `. ×${t.count}` : ''}`, LOG_MAP_LIMITS.body), at: iso(t.at), topic: moves, app: appOf(t.platform), person, ring: null, source: RELATE_SOURCE, mine: t.by === 'you', lines: [], avatar: null })
    }
    for (const topic of [steps, facts, moves]) if (items.some((i) => i.topic === topic)) topics.push(topic)
    if (topics.length) groups.push({ title: cut(block.title ?? `Relate: ${about}`, LOG_MAP_LIMITS.title), summary: cut(block.summary ?? '', LOG_MAP_LIMITS.preview), topics })
  }
  return { items, groups }
}

export function withRelate(map: LogMap, contexts: readonly RelateContext[]): LogMap {
  if (!contexts.length) return map
  const { items, groups } = relateItemsOf(contexts)
  if (!items.length) return map
  return { ...map, items: [...map.items, ...items], groups: [...groups, ...(map.groups ?? [])], counts: { ...map.counts, shown: map.counts.shown + items.length }, rev: `${map.rev}:relate:${contexts.map((c) => `${c.about}@${c.block.summary?.length ?? 0}`).join(',')}` }
}

export function contextPeopleOf(map: LogMap, most: number = RELATE_CONTEXT_PEOPLE): string[] {
  const counts = new Map<string, number>()
  for (const item of map.items) if (item.person && item.source !== RELATE_SOURCE) counts.set(item.person, (counts.get(item.person) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, most).map(([name]) => name)
}

export const CONTEXT_KINDS = ['person', 'room', 'fact', 'message', 'opportunity', 'memory'] as const

export type ContextKind = (typeof CONTEXT_KINDS)[number]

export const CONTEXT_LIMIT = 80

export const newestFirst = <T extends { at: string | null }>(items: readonly T[]): T[] => [...items].sort((a, b) => (a.at ? 0 : 1) - (b.at ? 0 : 1) || (b.at ?? '').localeCompare(a.at ?? ''))

export interface ContextItem {
  kind: ContextKind
  title: string
  text: string
  who: string | null
  where: string | null
  platform: string | null
  at: string | null
  how: string | null
  introducers: string[]
  source: string
}

const OPEN_SLOTS: ReadonlySet<string> = new Set(['promisedByOwner', 'promisedByThem', 'owes', 'owedToOwner'])

const detail = (state: MachineState, label: string): string | null => state.details?.find((d) => d.label === label)?.value ?? null

const handlesIn = (value: string | null): string[] => (value ? value.split(/,\s*/).map((h) => h.trim()).filter(Boolean) : [])

export const contextKey = (item: Pick<ContextItem, 'who' | 'text' | 'title' | 'at'>): string => `${(item.text || item.title).replace(/…$/, '').replace(/\W+/g, ' ').trim().toLowerCase().slice(0, 60)}|${(item.at ?? '').slice(0, 16) || (item.who ?? '').replace(/^@/, '').trim().toLowerCase()}`

const INTRODUCER_CARDS = 4

export function contextListOf(contexts: readonly RelateContext[], map: LogMap | null = null, limit: number = CONTEXT_LIMIT): ContextItem[] {
  const out: ContextItem[] = []
  const seen = new Set<string>()
  const add = (item: ContextItem) => {
    const key = contextKey(item)
    if (seen.has(key)) return
    seen.add(key)
    out.push(item)
  }
  for (const { about, block } of contexts) {
    const now = block.states.find((s) => s.current)
    const introducers = [...new Set(block.states.flatMap((s) => handlesIn(detail(s, 'Could introduce'))))]
    const where = [...new Set(block.states.map((s) => detail(s, 'Where')).filter((w): w is string => Boolean(w)))].join('; ') || null
    if (block.view === 'person') add({ kind: 'person', title: about, text: block.summary ?? '', who: about, where, platform: block.platform && block.platform !== 'all' ? block.platform : now?.platform ?? null, at: iso(now?.at), how: now?.label ?? null, introducers, source: RELATE_SOURCE })
    if (block.view === 'person') for (const handle of introducers.slice(0, INTRODUCER_CARDS)) add({ kind: 'person', title: `@${handle.replace(/^@/, '')}`, text: `Could introduce you to ${about}`, who: `@${handle.replace(/^@/, '')}`, where: null, platform: block.platform && block.platform !== 'all' ? block.platform : now?.platform ?? null, at: null, how: 'could introduce you', introducers: [], source: RELATE_SOURCE })
    for (const state of block.states) {
      if (block.view !== 'person' && (state.kind === 'Room' || state.kind === 'Server')) add({ kind: 'room', title: state.label, text: state.explain ?? '', who: null, where: state.label, platform: state.platform ?? null, at: iso(state.at), how: state.note ?? null, introducers: [], source: RELATE_SOURCE })
      if (block.view !== 'person' && state.kind === 'Identity') add({ kind: 'person', title: state.label, text: state.explain ?? '', who: state.label, where: block.title ?? null, platform: state.platform ?? null, at: iso(state.at), how: state.note ?? null, introducers: [], source: RELATE_SOURCE })
      for (const q of state.quotes ?? []) add({ kind: 'message', title: state.label, text: q.text, who: q.who, where: q.platform ? appOf(q.platform) : null, platform: q.platform ?? null, at: iso(q.at), how: block.view === 'person' ? state.label : state.note ?? null, introducers: [], source: RELATE_SOURCE })
      const who = block.view === 'person' ? about : state.kind === 'Identity' ? state.label : null
      for (const f of (state.facts ?? []).filter((each) => fitsSlot(each.slot, each.quote && !/^no source line/.test(each.quote) ? each.quote : each.text))) add({ kind: OPEN_SLOTS.has(f.slot) ? 'opportunity' : 'fact', title: FACT_TITLES[f.slot]?.(who ?? about) ?? f.slot, text: f.text, who, where: state.platform ? `on ${appOf(state.platform)}` : null, platform: state.platform ?? null, at: /^\d{4}-/.test(f.at) ? f.at : null, how: block.view === 'person' ? now?.label ?? null : state.label, introducers: block.view === 'person' ? introducers : [], source: RELATE_SOURCE })
      for (const p of state.people ?? []) add({ kind: 'person', title: `@${p.handle.replace(/^@/, '')}`, text: p.facts?.[0] ? `${p.facts[0].slot}: ${p.facts[0].text}` : p.next ? `next: ${p.next}` : '', who: `@${p.handle.replace(/^@/, '')}`, where: null, platform: p.platform, at: iso(p.at), how: state.label, introducers: [], source: RELATE_SOURCE })
    }
    for (const t of block.transitions.filter((x) => x.next)) add({ kind: 'opportunity', title: `Next with ${about}: ${t.event}`, text: `${t.event}${t.tool ? ` with ${t.tool}` : ''}${t.note ? ` (${t.note})` : ''}`, who: block.view === 'person' ? about : null, where: null, platform: t.platform ?? null, at: null, how: block.states.find((s) => s.id === t.from)?.label ?? null, introducers, source: RELATE_SOURCE })
  }
  const known = new Map(contexts.filter((c) => c.block.view === 'person').map((c) => [c.about.replace(/^@/, '').toLowerCase(), { how: c.block.states.find((s) => s.current)?.label ?? null, introducers: [...new Set(c.block.states.flatMap((s) => handlesIn(detail(s, 'Could introduce'))))] }]))
  const knownOf = (who: string | null) => (who ? known.get(who.replace(/^@/, '').toLowerCase()) : undefined)
  for (const item of map?.items ?? []) {
    if (item.source === RELATE_SOURCE) continue
    if (item.kind === 'chat') add({ kind: 'message', title: item.title, text: item.preview, who: item.mine ? 'You' : item.person, where: item.source, platform: item.chat?.platform ?? null, at: item.at, how: knownOf(item.person)?.how ?? null, introducers: knownOf(item.person)?.introducers ?? [], source: item.app })
    else if (item.kind === 'fact') add({ kind: item.slot && OPEN_SLOTS.has(item.slot) ? 'opportunity' : 'fact', title: (item.slot && FACT_TITLES[item.slot]?.(item.person ?? 'them')) || FACT_TOPICS[item.slot ?? ''] || 'What log knows', text: item.title, who: item.person, where: item.source, platform: item.chat?.platform ?? null, at: item.at, how: knownOf(item.person)?.how ?? null, introducers: knownOf(item.person)?.introducers ?? [], source: item.app })
  }
  return newestFirst(out).slice(0, limit)
}

export function contextText(list: readonly ContextItem[]): string {
  if (!list.length) return ''
  const lines = list.map((c) => `- [${c.kind}] ${c.title}${c.who && c.who !== c.title ? ` · ${c.who}` : ''}${c.where ? ` · ${c.where}` : ''}${c.at ? ` · ${c.at.slice(0, 10)}` : ''}${c.how ? ` · ${c.how}` : ''}${c.introducers.length ? ` · could introduce: ${c.introducers.join(', ')}` : ''}${c.text ? `: ${cut(c.text, LOG_MAP_LIMITS.preview)}` : ''}`)
  return ['Context beside the map (who said it, where, how you know them, who could introduce, what is open):', ...lines].join('\n')
}
