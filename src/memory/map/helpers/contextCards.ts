import type { ContextItem, ContextKind } from './relationships'
import type { LogMapCard } from '../types'

export const CONTEXT_CARD_GROUP = { id: 'ctx', title: 'Context' } as const

export const CONTEXT_CARD_TOPICS: Readonly<Record<ContextKind, { id: string; title: string }>> = {
  person: { id: 'ctxPerson', title: 'People' },
  room: { id: 'ctxRoom', title: 'Rooms' },
  fact: { id: 'ctxFact', title: 'What log knows' },
  message: { id: 'ctxMessage', title: 'What was said' },
  opportunity: { id: 'ctxOpportunity', title: 'Opportunities' },
  memory: { id: 'ctxMemory', title: 'Memories' },
}

const CARD_WIDTH_CHARS = 38

const LINE_PX = 21

const linesOf = (text: string): number => Math.max(1, Math.ceil(text.length / CARD_WIDTH_CHARS))

const personLead = (item: ContextItem) => (item.who ? { kind: 'person', name: item.who, ...(item.platform ? { platform: item.platform } : {}) } : item.platform ? { kind: 'app', platform: item.platform } : { kind: 'glyph', glyph: 'unknown' })

const APP_NAMES: Readonly<Record<string, string>> = { twitter: 'X', discord: 'Discord', instagram: 'Instagram', telegram: 'Telegram', slack: 'Slack', reddit: 'Reddit', linkedin: 'LinkedIn', gmail: 'Gmail' }

const subtitleOf = (item: ContextItem): string[] => {
  const app = item.platform ? APP_NAMES[item.platform] ?? item.platform : null
  const where = item.where?.replace(/^(dm|group|channel) on (\w+)$/i, (_, kind: string, on: string) => `${kind === 'dm' ? 'DM' : kind[0].toUpperCase() + kind.slice(1)} on ${APP_NAMES[on.toLowerCase()] ?? on}`) ?? null
  const shown = where && app && where.toLowerCase().includes(app.toLowerCase()) ? [where] : [app, where]
  return [...shown, item.how].filter((part): part is string => Boolean(part)).slice(0, 3)
}

const when = (item: ContextItem): string | null => (item.at ? new Date(item.at).toISOString().slice(0, 10) : null)

export function actionOf(item: ContextItem, text: string): { label: string; tone: 'primary'; ask: string } {
  const who = (item.who ?? 'them').replace(/^@/, '')
  const on = item.platform ? ` on ${APP_NAMES[item.platform] ?? item.platform}` : ''
  const said = `"${text.replace(/\s+/g, ' ').trim().slice(0, 200)}"`
  if (/^You promised/i.test(item.title)) return { label: 'Follow up', tone: 'primary', ask: `Follow up with ${who}${on} about what I promised them: ${said}` }
  if (/promised you/i.test(item.title)) return { label: 'Ask how it went', tone: 'primary', ask: `Ask ${who}${on} how it's going with what they promised: ${said}` }
  if (/waiting on your reply/i.test(item.title)) return { label: 'Reply', tone: 'primary', ask: `Reply to ${who}${on}. They said: ${said}` }
  if (/^You owe/i.test(item.title)) return { label: 'Sort it', tone: 'primary', ask: `Sort out what I owe ${who}${on}: ${said}` }
  if (/owes you/i.test(item.title)) return { label: 'Remind them', tone: 'primary', ask: `Remind ${who}${on} about what they owe me: ${said}` }
  return { label: 'Do it', tone: 'primary', ask: `${item.title}: ${said}` }
}

export function contextCardOf(item: ContextItem): LogMapCard {
  const subtitle = subtitleOf(item)
  const text = item.text.trim()
  const introducers = item.introducers.length ? [{ kind: 'people', heading: 'Could introduce', people: item.introducers.slice(0, 6).map((name) => ({ name, ...(item.platform ? { platform: item.platform } : {}) })) }] : []
  const open = item.who && item.platform ? [{ label: 'Open the thread', ask: `Open my ${item.platform} thread with ${item.who}` }] : []
  const base = 92 + (introducers.length ? 96 : 0) + (open.length ? 64 : 0)
  if (item.kind === 'message') {
    return { family: 'note', head: { title: item.who ? `${item.who} said` : item.title, subtitle, lead: personLead(item) }, parts: [{ kind: 'quote', name: item.who ?? item.title, ...(item.platform ? { platform: item.platform } : {}), text }], buttons: open, h: base + 24 + linesOf(text) * LINE_PX }
  }
  if (item.kind === 'fact') {
    return { family: 'note', head: { title: item.who ?? item.title, subtitle, lead: personLead(item) }, parts: [{ kind: 'facts', facts: [{ label: item.title, value: text, ...(when(item) ? { note: `${item.source}, ${when(item)}` } : { note: item.source }) }] }], buttons: open, h: base + 40 + linesOf(text) * 26 }
  }
  if (item.kind === 'opportunity') {
    return { family: 'action', head: { title: item.title, subtitle, state: 'working', lead: personLead(item) }, parts: [{ kind: 'text', markdown: text }, ...introducers], buttons: [actionOf(item, text)], h: base + 64 + linesOf(text) * LINE_PX }
  }
  if (item.kind === 'room') {
    return { family: 'note', head: { title: item.where ?? item.title, subtitle: subtitle.filter((part) => part !== item.where), lead: item.platform ? { kind: 'app', platform: item.platform } : { kind: 'glyph', glyph: 'system' } }, parts: [{ kind: 'text', markdown: text }, ...introducers], buttons: [], h: base + linesOf(text) * LINE_PX }
  }
  return { family: 'note', head: { title: item.who ?? item.title, subtitle, lead: personLead(item) }, parts: [{ kind: 'text', markdown: text }, ...introducers], buttons: open, h: base + linesOf(text) * LINE_PX }
}

interface KitMapWithCards {
  topics: { id: string; parent: string; title: string; summary: string; count: number }[]
  items: { key: string; kind: string; at: number; topic: string; title: string; preview: string; by: string | null; shape?: number; logCard?: LogMapCard }[]
}

const PLATFORM_OF_KIND: Readonly<Record<string, string>> = { x: 'twitter', twitter: 'twitter', discord: 'discord', slack: 'slack', instagram: 'instagram', telegram: 'telegram', reddit: 'reddit', linkedin: 'linkedin', tiktok: 'tiktok', youtube: 'youtube', gmail: 'gmail' }

interface KitMapItem {
  title: string
  preview: string
  by: string | null
  kind: string
  place?: string
  lines?: [string, string, number?][]
}

export function itemCardOf(item: KitMapItem): LogMapCard {
  const platform = PLATFORM_OF_KIND[item.kind] ?? null
  const lead = item.by && item.by !== 'me' ? { kind: 'person', name: item.by, ...(platform ? { platform } : {}) } : platform ? { kind: 'app', platform } : { kind: 'glyph', glyph: 'system' }
  const subtitle = [item.preview, item.place].filter((part): part is string => Boolean(part)).slice(0, 2)
  const last = item.lines?.filter(([who]) => who !== 'me').at(-1)
  const quote = last && last[1] !== item.title ? [{ kind: 'quote', name: last[0], ...(platform ? { platform } : {}), text: last[1] }] : []
  const open = item.by && item.by !== 'me' && platform ? [{ label: 'Open the thread', ask: `Open my ${platform} thread with ${item.by}` }] : []
  return { family: 'note', head: { title: item.title, subtitle, lead }, parts: quote, buttons: open, h: 72 + linesOf(item.title) * LINE_PX + (quote.length ? 80 : 0) + (open.length ? 64 : 0) }
}

export function withItemCards<T extends KitMapWithCards>(map: T): T {
  return { ...map, items: map.items.map((item) => (item.logCard ? item : { ...item, logCard: itemCardOf(item as unknown as KitMapItem) })) }
}

export function withContextCards<T extends KitMapWithCards>(map: T, context: readonly ContextItem[], now: number = Date.now()): T {
  if (!map.items.length) return map
  if (!context.length) return withItemCards(map)
  const kind = map.items[0].kind
  const used = new Map<ContextKind, number>()
  const items = context.map((item, index) => {
    used.set(item.kind, (used.get(item.kind) ?? 0) + 1)
    const at = item.at ? Date.parse(item.at) : NaN
    const title = [item.who, item.title].filter(Boolean).join(': ')
    return { key: `ctx${index}`, kind, at: Number.isFinite(at) ? at : now - index * 60_000, topic: CONTEXT_CARD_TOPICS[item.kind].id, title: title || item.text.slice(0, 80), preview: item.text.slice(0, 160), by: item.who, shape: 1, logCard: contextCardOf(item) }
  })
  const topics = [
    { id: CONTEXT_CARD_GROUP.id, parent: '0', title: CONTEXT_CARD_GROUP.title, summary: `${context.length} from Relate and log`, count: context.length },
    ...[...used].map(([each, count]) => ({ id: CONTEXT_CARD_TOPICS[each].id, parent: CONTEXT_CARD_GROUP.id, title: CONTEXT_CARD_TOPICS[each].title, summary: `${count}`, count })),
  ]
  return { ...map, topics: [...map.topics, ...topics], items: [...withItemCards(map).items, ...items] }
}

export const ROUTE_CARD_GROUP = { id: 'route', title: 'The way in' } as const

export interface RouteCards {
  name: string
  cards: Record<string, unknown>[]
}

const PART_PX: Readonly<Record<string, number>> = { quote: 84, facts: 118, people: 112, divider: 16 }

function routeCardHeight(card: Record<string, unknown>): number {
  const parts = (card.parts ?? []) as { kind: string; markdown?: string; rows?: unknown[] }[]
  const buttons = Array.isArray(card.buttons) && card.buttons.length ? 64 : 0
  return 92 + buttons + parts.reduce((sum, part) => sum + (part.kind === 'rows' ? 40 + (part.rows?.length ?? 0) * 64 : part.kind === 'text' ? linesOf(part.markdown ?? '') * LINE_PX + 12 : PART_PX[part.kind] ?? 48), 0)
}

type Card = Record<string, unknown>

interface Hop {
  title: string
  who: string | null
  cards: Card[]
}

const nameKey = (value: string | null | undefined): string => (value ?? '').trim().replace(/^@/, '').toLowerCase()

const PART_TITLES: Readonly<Record<string, string>> = { quote: 'said', rows: 'How it goes', text: 'Why them', people: 'Other ways in' }

function satellitesOf(card: Card): Card[] {
  const head = (card.head ?? {}) as { title?: string; lead?: Card }
  const name = head.title ?? ''
  const parts = (card.parts ?? []) as Card[]
  const kept = parts.filter((part) => part.kind === 'facts')
  const center = { ...card, parts: kept }
  const around = parts.filter((part) => part.kind !== 'facts').map((part) => {
    const kind = String(part.kind)
    const title = kind === 'quote' ? `${name} said` : kind === 'text' && String(part.markdown ?? '').startsWith('You are both in') ? 'Where you meet' : PART_TITLES[kind] ?? name
    return { family: 'note', head: { title, subtitle: [name], ...(head.lead ? { lead: head.lead } : {}) }, parts: [kind === 'rows' ? { ...part, heading: undefined } : part], buttons: [] } as Card
  })
  return [center, ...around]
}

function hopsOf(route: RouteCards): Hop[] {
  return route.cards.map((card) => {
    const id = String(card.id ?? '')
    const head = (card.head ?? {}) as { title?: string; lead?: { kind?: string; name?: string } }
    if (id.endsWith('-step')) return { title: head.title ?? route.name, who: head.lead?.kind === 'person' ? head.lead.name ?? head.title ?? null : head.title ?? null, cards: satellitesOf(card) }
    return { title: head.title ?? route.name, who: null, cards: [card] }
  })
}

export function withRouteCards<T extends KitMapWithCards>(map: T, routes: readonly RouteCards[], now: number = Date.now()): T {
  const drawn = routes.filter((route) => route.cards.length)
  if (!drawn.length || !map.items.length) return map
  const kind = map.items[0].kind
  const routeHops = drawn.map(hopsOf)
  const hopOf = new Map<string, string>()
  routeHops.forEach((hops, at) => hops.forEach((hop, step) => hop.who && !hopOf.has(nameKey(hop.who)) && hopOf.set(nameKey(hop.who), `${ROUTE_CARD_GROUP.id}${at}h${step}`)))
  const pulled = map.items.map((item) => {
    const topic = item.key.startsWith('ctx') ? hopOf.get(nameKey(item.by)) : undefined
    return topic ? { ...item, topic } : item
  })
  const counts = new Map<string, number>()
  for (const item of pulled) counts.set(item.topic, (counts.get(item.topic) ?? 0) + 1)
  const topics = [
    { id: ROUTE_CARD_GROUP.id, parent: '0', title: ROUTE_CARD_GROUP.title, summary: `${drawn.length} ${drawn.length === 1 ? 'path' : 'paths'} from Relate`, count: 0 },
    ...drawn.map((route, at) => ({ id: `${ROUTE_CARD_GROUP.id}${at}`, parent: ROUTE_CARD_GROUP.id, title: `The way to ${route.name}`, summary: `${routeHops[at].length} stops`, count: 0 })),
    ...routeHops.flatMap((hops, at) => hops.map((hop, step) => {
      const id = `${ROUTE_CARD_GROUP.id}${at}h${step}`
      return { id, parent: `${ROUTE_CARD_GROUP.id}${at}`, title: hop.title, summary: `${hop.cards.length + (counts.get(id) ?? 0)} cards`, count: hop.cards.length + (counts.get(id) ?? 0) }
    })),
  ]
  const items = routeHops.flatMap((hops, at) => hops.flatMap((hop, step) => hop.cards.map((card, index) => {
    const head = (card.head ?? {}) as { title?: string; subtitle?: string[]; lead?: { kind?: string; name?: string } }
    return { key: `${ROUTE_CARD_GROUP.id}${at}h${step}c${index}`, kind, at: now - (step * 10 + index) * 60_000, topic: `${ROUTE_CARD_GROUP.id}${at}h${step}`, title: head.title ?? drawn[at].name, preview: (head.subtitle ?? []).join(' · '), by: head.lead?.kind === 'person' ? head.lead.name ?? null : null, shape: 1, logCard: { ...card, h: routeCardHeight(card) } as unknown as LogMapCard }
  })))
  const sizes = new Map<string, number>()
  for (const item of [...pulled, ...items]) sizes.set(item.topic, (sizes.get(item.topic) ?? 0) + 1)
  const sized = topics.map((topic) => (topic.count ? topic : { ...topic, count: [...sizes].filter(([id]) => id.startsWith(topic.id)).reduce((sum, [, n]) => sum + n, 0) }))
  return { ...map, topics: [...map.topics, ...sized], items: [...pulled, ...items] }
}


export function onlyRoutes<T extends KitMapWithCards>(map: T): T {
  const kept = map.items.filter((item) => item.topic.startsWith(ROUTE_CARD_GROUP.id))
  if (!kept.length) return map
  const routeOf = (topic: string) => topic.replace(/h\d+$/, '')
  const order = (topic: string) => Number(/h(\d+)$/.exec(topic)?.[1] ?? 0)
  const ordered = [...kept].sort((a, b) => routeOf(a.topic).localeCompare(routeOf(b.topic)) || order(a.topic) - order(b.topic) || Number(a.key.startsWith('ctx')) - Number(b.key.startsWith('ctx')))
  const regions = map.topics.filter((topic) => /^route\d+$/.test(topic.id)).map((topic) => ({ ...topic, parent: '0', count: ordered.filter((item) => routeOf(item.topic) === topic.id).length }))
  return { ...map, topics: regions, items: ordered.map((item, index) => ({ ...item, topic: routeOf(item.topic), at: Date.now() - index * 60_000 })) }
}

export const VOICE_MARKER = /\(audio: ([^)]+)\)/g

const SAID_NOTE = /\(voice note: "([\s\S]*?)"\)/g

export function voiceNoteText(text: string, transcriptOf: (name: string) => string | null): string {
  return text.replace(SAID_NOTE, (_, said: string) => `Voice note: "${said}"`).replace(/\(voice note: "/g, 'Voice note: "').replace(VOICE_MARKER, (_, name: string) => {
    const said = transcriptOf(name.trim())?.replace(/\s+/g, ' ').trim()
    return said ? `Voice note: "${said}"` : 'Voice note, not transcribed yet'
  })
}

interface VoiceMapItem {
  title: string
  preview: string
  lines?: [string, string, number?][]
}

export function withVoiceNotes<T extends { items: object[] }>(map: T, context: ContextItem[], transcriptOf: (name: string) => string | null): T {
  const fix = (text: string) => (text.includes('(audio: ') || text.includes('(voice note: ') ? voiceNoteText(text, transcriptOf) : text)
  for (const item of context) {
    item.text = fix(item.text)
    item.title = fix(item.title)
  }
  return { ...map, items: map.items.map((raw) => {
    const item = raw as VoiceMapItem
    return { ...item, title: fix(item.title), preview: fix(item.preview), ...(item.lines ? { lines: item.lines.map(([who, said, at]) => [who, fix(said), at]) } : {}) }
  }) }
}
