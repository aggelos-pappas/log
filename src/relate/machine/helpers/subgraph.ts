import type { Database } from 'bun:sqlite'
import type { Connection } from '@relate/relate'
import { GraphReadOnly, readOnlyGraphRows } from '../../graph/client'
import type { Ask } from '../../graph/types'
import { ladderOf, MACHINE_BLOCK, MACHINE_LIMITS } from '../types'
import type { MachineQuote, MachineState, MachineTone, MachineTransition, StateMachineBlock, SubgraphView } from '../types'
import { evidenceOf } from './read'
import { episodesIn, factsFor, messagesIn, namesOf, quoteOf } from './said'
import { nextMoveOf, stageLabelOf, standingOf } from './stages'

export type SubgraphAnswer = { ok: true; block: StateMachineBlock } | { ok: false; code: 'relateMachineNoMatch' | 'relateMachineReadOnly'; problem: string }

const SUBGRAPH_PEOPLE = { room: 12, server: 10 } as const

const clip = (text: string, n: number): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat
}

const isoDay = (ms: number | null | undefined): string => (ms ? new Date(ms).toISOString().slice(0, 10) : 'unknown')

const num = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null)

const isoMs = (v: unknown): number | null => {
  if (typeof v === 'number') return v
  const ms = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isFinite(ms) ? ms : null
}

const through = (throughSeq: number | null): string => (throughSeq !== null ? `. Relate graph through event ${throughSeq}.` : '.')

const roomLabel = (name: string | null, kind: string): string => (name ? (kind === 'channel' && !name.includes('#') ? `#${name}` : name) : kind === 'dm' ? 'a direct chat' : 'a group chat')

interface Found {
  key: string
  name: string | null
  platform: string
  kind: string
  server: string | null
  serverKey: string | null
  lastAtMs: number | null
}

function bestMatch<T extends { name: string | null; lastAtMs: number | null }>(items: readonly T[], asked: string, extra: (item: T) => readonly string[] = () => []): T | null {
  const want = asked.trim().replace(/^#/, '').toLowerCase()
  if (!want) return null
  const tierOf = (item: T): number => {
    const names = [item.name, ...extra(item)].filter((n): n is string => Boolean(n)).map((n) => n.toLowerCase())
    if (names.some((n) => n === want || n.replace(/^#/, '') === want)) return 3
    if (names.some((n) => n.endsWith(`#${want}`))) return 2
    if (names.some((n) => n.includes(want))) return 1
    return 0
  }
  const ranked = items.map((item) => ({ item, tier: tierOf(item) })).filter((x) => x.tier > 0).sort((a, b) => b.tier - a.tier || (b.item.lastAtMs ?? 0) - (a.item.lastAtMs ?? 0))
  return ranked[0]?.item ?? null
}

async function roomsAll(read: Ask): Promise<Found[]> {
  return (await read("MATCH (r:Room) WHERE r.kind <> 'dm' RETURN r.key AS key, r.name AS name, r.platform AS platform, r.kind AS kind, r.server AS server, r.serverKey AS serverKey, r.lastAtMs AS lastAtMs")).map((r) => ({ key: String(r.key), name: (r.name as string | null) ?? null, platform: String(r.platform ?? ''), kind: String(r.kind ?? ''), server: (r.server as string | null) ?? null, serverKey: (r.serverKey as string | null) ?? null, lastAtMs: num(r.lastAtMs) }))
}

interface Member {
  key: string
  handle: string | null
  name: string | null
  platform: string
  messages: number
  firstAt: number | null
  lastAt: number | null
  rooms: Set<string>
}

async function membersOf(read: Ask, rooms: readonly string[]): Promise<Map<string, Member>> {
  const out = new Map<string, Member>()
  const rows = await read('MATCH (i:Identity)-[x:SAID|MEMBER_OF]->(r:Room) WHERE r.key IN $rooms AND NOT i.owner RETURN i.key AS key, i.handle AS handle, i.name AS name, i.platform AS platform, r.key AS room, type(x) AS kind, x.messages AS messages, x.firstAtMs AS firstAtMs, x.lastAtMs AS lastAtMs, x.firstSeenAt AS firstSeenAt, x.lastSeenAt AS lastSeenAt', { rooms: [...rooms] })
  for (const r of rows) {
    const key = String(r.key)
    const held = out.get(key) ?? { key, handle: (r.handle as string | null) ?? null, name: (r.name as string | null) ?? null, platform: String(r.platform ?? ''), messages: 0, firstAt: null, lastAt: null, rooms: new Set<string>() }
    held.rooms.add(String(r.room))
    if (r.kind === 'SAID') held.messages += num(r.messages) ?? 0
    const first = num(r.firstAtMs) ?? isoMs(r.firstSeenAt)
    const last = num(r.lastAtMs) ?? isoMs(r.lastSeenAt)
    if (first !== null && (held.firstAt === null || first < held.firstAt)) held.firstAt = first
    if (last !== null && (held.lastAt === null || last > held.lastAt)) held.lastAt = last
    out.set(key, held)
  }
  return out
}

async function ownerIn(read: Ask, rooms: readonly string[]): Promise<Map<string, { messages: number; lastAt: number | null; account: string }>> {
  const out = new Map<string, { messages: number; lastAt: number | null; account: string }>()
  for (const r of await read('MATCH (a:Account)-[x:SAID]->(r:Room) WHERE r.key IN $rooms RETURN r.key AS room, a.account AS account, x.messages AS messages, x.lastAtMs AS lastAtMs', { rooms: [...rooms] })) out.set(String(r.room), { messages: num(r.messages) ?? 0, lastAt: num(r.lastAtMs), account: String(r.account ?? '') })
  return out
}

const whoLabel = (m: { handle: string | null; name: string | null; key: string }): string => (m.handle ? `@${m.handle}` : m.name ?? m.key)

async function saidIn(read: Ask, handle: Database | null, rooms: readonly string[]): Promise<{ chatId: string; at: number | null; text: string; sender: string | null; fromOwner: boolean }[]> {
  const fromDb = messagesIn(handle, rooms)
  return fromDb.length ? fromDb : episodesIn(read, rooms, [])
}

async function peopleStates(read: Ask, handle: Database | null, people: readonly Member[], said: Awaited<ReturnType<typeof saidIn>>, where: string): Promise<MachineState[]> {
  const evidence = await evidenceOf(read, people.map((p) => p.key))
  const names = await namesOf(read, people.map((p) => p.key), '')
  const states: MachineState[] = []
  for (const [i, p] of people.entries()) {
    const e = evidence.get(p.key)
    const standing = e ? standingOf(e) : null
    const stage = standing ? stageLabelOf(standing.platform, standing.stage) : 'New'
    const tone = standing ? ladderOf(standing.platform).states.find((s) => s.id === standing.stage)?.tone ?? 'gray' : 'gray'
    const next = standing ? nextMoveOf(standing) : null
    const own = { keys: new Set([p.key]), person: whoLabel(p), of: (sender: string | null) => (sender === p.key ? whoLabel(p) : names.of(sender)) }
    const quotes: MachineQuote[] = said.filter((s) => s.sender === p.key && !s.fromOwner).slice(-MACHINE_LIMITS.quotes).map((s) => quoteOf(s, own))
    const facts = await factsFor(read, [p.key], e?.personId ?? null)
    const wrote = p.messages ? `wrote ${p.messages} message${p.messages === 1 ? '' : 's'} ${where}` : `is a member ${where}`
    states.push({
      id: `p${i + 1}`,
      label: clip(whoLabel(p), 28),
      note: stage,
      kind: 'Identity',
      tone,
      visited: true,
      platform: p.platform,
      ...(p.lastAt ? { at: p.lastAt } : {}),
      explain: clip(`${whoLabel(p)} ${wrote}, last on ${isoDay(p.lastAt)}; with you: ${stage.toLowerCase()}${next ? `; next: ${next.event}${next.tool ? ` with ${next.tool}` : ''}` : ''}.`, MACHINE_LIMITS.explain),
      details: [{ label: 'With you', value: stage }, { label: 'Platform', value: p.platform }, { label: 'Messages here', value: String(p.messages) }, ...(next ? [{ label: 'Next move', value: `${next.event}${next.tool ? ` with ${next.tool}` : ''}` }] : [])],
      ...(quotes.length ? { quotes } : {}),
      ...(facts.length ? { facts: facts.slice(0, MACHINE_LIMITS.personFacts) } : {}),
    })
  }
  return states
}

function wroteEdge(id: string, from: string, to: string, m: Member, room: string): MachineTransition {
  return { id, from, to, event: m.messages ? `wrote ×${m.messages}` : 'member', by: 'them', ...(m.lastAt ? { at: m.lastAt } : {}), ...(m.messages ? { count: m.messages, taken: true } : { dashed: true }), note: clip(`in ${room}`, MACHINE_LIMITS.note) }
}

const rankPeople = (members: Map<string, Member>, most: number): Member[] => [...members.values()].sort((a, b) => b.messages - a.messages || (b.lastAt ?? 0) - (a.lastAt ?? 0) || whoLabel(a).localeCompare(whoLabel(b))).slice(0, most)

function youState(owner: { messages: number; lastAt: number | null; account: string } | undefined, where: string): MachineState | null {
  if (!owner) return null
  return { id: 'you', label: 'You', note: `@${owner.account}`, kind: 'Account', tone: 'gray', visited: true, initial: true, ...(owner.lastAt ? { at: owner.lastAt } : {}), explain: clip(`You wrote ${owner.messages} message${owner.messages === 1 ? '' : 's'} ${where}, last on ${isoDay(owner.lastAt)}.`, MACHINE_LIMITS.explain), details: [{ label: 'Account', value: `@${owner.account}` }] }
}

export async function roomBlock(read: Ask, handle: Database | null, asked: string, throughSeq: number | null): Promise<SubgraphAnswer> {
  const room = bestMatch(await roomsAll(read), asked, (r) => [r.key])
  if (!room) return { ok: false, code: 'relateMachineNoMatch', problem: `no room in the Relate graph is named "${asked}"` }
  const label = roomLabel(room.name, room.kind)
  const members = await membersOf(read, [room.key])
  const people = rankPeople(members, SUBGRAPH_PEOPLE.room)
  const said = await saidIn(read, handle, [room.key])
  const names = await namesOf(read, people.map((p) => p.key), '')
  const states: MachineState[] = [{ id: 'room', label: clip(label, 28), note: `${room.kind} on ${room.platform}`, kind: 'Room', tone: 'teal', current: true, visited: true, platform: room.platform, ...(room.lastAtMs ? { at: room.lastAtMs } : {}), explain: clip(`${label}: ${members.size} ${members.size === 1 ? 'person' : 'people'} the graph knows here, last message on ${isoDay(room.lastAtMs)}${members.size > people.length ? `; the ${people.length} who wrote most are drawn` : ''}.`, MACHINE_LIMITS.explain), details: [{ label: 'Kind', value: room.kind }, { label: 'Platform', value: room.platform }, { label: 'People here', value: String(members.size) }, ...(room.server ? [{ label: 'Server', value: room.server }] : [])], ...(said.length ? { quotes: said.slice(-MACHINE_LIMITS.quotes).map((s) => quoteOf(s, names)) } : {}) }]
  const transitions: MachineTransition[] = []
  if (room.serverKey || room.server) {
    states.push({ id: 'server', label: clip(room.server ?? 'its server', 28), note: `server on ${room.platform}`, kind: 'Server', tone: 'purple', visited: true, final: true, explain: clip(`${label} is a channel of ${room.server ?? 'a server'}.`, MACHINE_LIMITS.explain) })
    transitions.push({ id: 'inServer', from: 'room', to: 'server', event: 'in server' })
  }
  const owner = youState((await ownerIn(read, [room.key])).get(room.key), `in ${label}`)
  if (owner) {
    states.push(owner)
    transitions.push({ id: 'youWrote', from: 'you', to: 'room', event: 'you wrote', by: 'you', taken: true, ...(owner.at ? { at: owner.at } : {}) })
  }
  states.push(...(await peopleStates(read, handle, people, said, `in ${label}`)))
  people.forEach((p, i) => transitions.push(wroteEdge(`wrote${i + 1}`, `p${i + 1}`, 'room', p, label)))
  const summary = `${label} on ${room.platform}: ${members.size} ${members.size === 1 ? 'person' : 'people'}${people[0] ? `, most active ${whoLabel(people[0])}` : ''}${through(throughSeq)}`
  return { ok: true, block: { type: MACHINE_BLOCK, title: `Around ${clip(label, 60)}`, view: 'room', summary, states: states.slice(0, MACHINE_LIMITS.states), transitions: transitions.slice(0, MACHINE_LIMITS.transitions) } }
}

export async function serverBlock(read: Ask, handle: Database | null, asked: string, throughSeq: number | null): Promise<SubgraphAnswer> {
  const servers = (await read('MATCH (s:Server) RETURN s.key AS key, s.name AS name, s.platform AS platform')).map((r) => ({ key: String(r.key), name: (r.name as string | null) ?? null, platform: String(r.platform ?? ''), lastAtMs: null as number | null }))
  const rooms = await roomsAll(read)
  for (const r of rooms) if (r.server && !r.serverKey && !servers.some((s) => s.key === `named:${r.server}`)) servers.push({ key: `named:${r.server}`, name: r.server, platform: r.platform, lastAtMs: null })
  for (const s of servers) s.lastAtMs = Math.max(0, ...rooms.filter((r) => r.serverKey === s.key || (s.key.startsWith('named:') && r.server === s.name)).map((r) => r.lastAtMs ?? 0)) || null
  const server = bestMatch(servers, asked, (s) => [s.key])
  if (!server) return { ok: false, code: 'relateMachineNoMatch', problem: `no server in the Relate graph is named "${asked}"${servers.length ? '' : ' (the graph holds no servers)'}` }
  const name = server.name ?? server.key
  const inside = rooms.filter((r) => r.serverKey === server.key || (r.server !== null && r.server === server.name)).sort((a, b) => (b.lastAtMs ?? 0) - (a.lastAtMs ?? 0))
  const shown = inside.slice(0, MACHINE_LIMITS.rooms)
  const members = await membersOf(read, shown.map((r) => r.key))
  const people = rankPeople(members, SUBGRAPH_PEOPLE.server)
  const said = await saidIn(read, handle, shown.map((r) => r.key))
  const names = await namesOf(read, people.map((p) => p.key), '')
  const states: MachineState[] = [{ id: 'server', label: clip(name, 28), note: `server on ${server.platform}`, kind: 'Server', tone: 'purple', current: true, visited: true, final: true, platform: server.platform, ...(server.lastAtMs ? { at: server.lastAtMs } : {}), explain: clip(`${name}: ${inside.length} room${inside.length === 1 ? '' : 's'} and ${members.size} ${members.size === 1 ? 'person' : 'people'} the graph knows in the ${shown.length} newest.`, MACHINE_LIMITS.explain), details: [{ label: 'Platform', value: server.platform }, { label: 'Rooms', value: String(inside.length) }, { label: 'People', value: String(members.size) }] }]
  const transitions: MachineTransition[] = []
  const owners = await ownerIn(read, shown.map((r) => r.key))
  shown.forEach((r, i) => {
    const label = roomLabel(r.name, r.kind)
    const here = said.filter((s) => s.chatId === r.key)
    const count = [...members.values()].filter((m) => m.rooms.has(r.key)).length
    states.push({ id: `r${i + 1}`, label: clip(label, 28), note: `${r.kind} in ${name}`, kind: 'Room', tone: 'teal', visited: true, platform: r.platform, ...(r.lastAtMs ? { at: r.lastAtMs } : {}), explain: clip(`${label}: ${count} ${count === 1 ? 'person' : 'people'}, last message on ${isoDay(r.lastAtMs)}.`, MACHINE_LIMITS.explain), ...(here.length ? { quotes: here.slice(-MACHINE_LIMITS.quotes).map((s) => quoteOf(s, names)) } : {}) })
    transitions.push({ id: `in${i + 1}`, from: `r${i + 1}`, to: 'server', event: 'in server' })
  })
  const mine = [...owners.values()]
  const owner = youState(mine.length ? { messages: mine.reduce((n, o) => n + o.messages, 0), lastAt: Math.max(...mine.map((o) => o.lastAt ?? 0)) || null, account: mine[0].account } : undefined, `in ${name}`)
  if (owner) {
    states.push(owner)
    shown.forEach((r, i) => {
      if (owners.has(r.key)) transitions.push({ id: `you${i + 1}`, from: 'you', to: `r${i + 1}`, event: `you wrote ×${owners.get(r.key)!.messages}`, by: 'you', taken: true })
    })
  }
  const roomId = new Map(shown.map((r, i) => [r.key, `r${i + 1}`]))
  const roomName = new Map(shown.map((r) => [r.key, roomLabel(r.name, r.kind)]))
  states.push(...(await peopleStates(read, handle, people, said, `in ${name}`)))
  people.forEach((p, i) => {
    for (const k of p.rooms) if (roomId.has(k)) transitions.push(wroteEdge(`w${i + 1}${roomId.get(k)}`, `p${i + 1}`, roomId.get(k)!, p, roomName.get(k)!))
  })
  const summary = `${name} on ${server.platform}: ${inside.length} room${inside.length === 1 ? '' : 's'}, ${members.size} ${members.size === 1 ? 'person' : 'people'}${people[0] ? `, most active ${whoLabel(people[0])}` : ''}${through(throughSeq)}`
  return { ok: true, block: { type: MACHINE_BLOCK, title: `Around ${clip(name, 60)}`, view: 'server', summary, states: states.slice(0, MACHINE_LIMITS.states), transitions: transitions.filter((t) => states.slice(0, MACHINE_LIMITS.states).some((s) => s.id === t.from)).slice(0, MACHINE_LIMITS.transitions) } }
}

interface GraphNode {
  elementId: string
  labels: string[]
  properties: Record<string, unknown>
}

interface GraphEdge {
  elementId: string
  type: string
  startElementId: string
  endElementId: string
  properties: Record<string, unknown>
}

function collect(value: unknown, nodes: Map<string, GraphNode>, edges: Map<string, GraphEdge>, depth: number = 0): void {
  if (depth > 6 || value === null || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const v of value) collect(v, nodes, edges, depth + 1)
    return
  }
  const v = value as Record<string, unknown>
  if (v.kind === 'node' && typeof v.elementId === 'string') {
    if (!nodes.has(v.elementId)) nodes.set(v.elementId, { elementId: v.elementId, labels: (v.labels as string[]) ?? [], properties: (v.properties as Record<string, unknown>) ?? {} })
    return
  }
  if (v.kind === 'relationship' && typeof v.elementId === 'string') {
    if (!edges.has(v.elementId)) edges.set(v.elementId, { elementId: v.elementId, type: String(v.type ?? ''), startElementId: String(v.startElementId), endElementId: String(v.endElementId), properties: (v.properties as Record<string, unknown>) ?? {} })
    return
  }
  for (const inner of Object.values(v)) collect(inner, nodes, edges, depth + 1)
}

const LABEL_TONES: Record<string, MachineTone> = { Identity: 'blue', Person: 'blue', Account: 'gray', Room: 'teal', Server: 'purple', Post: 'pink', Fact: 'yellow', Episode: 'green', Leader: 'orange', Community: 'orange' }

function nodeLabel(n: GraphNode): string {
  const p = n.properties
  const label = n.labels[0] ?? 'Node'
  const text = (k: string): string | null => (typeof p[k] === 'string' && (p[k] as string).trim() ? (p[k] as string) : null)
  if (label === 'Identity') return text('handle') ? `@${text('handle')}` : text('name') ?? text('key') ?? label
  if (label === 'Account') return text('account') ? `You @${text('account')}` : 'You'
  if (label === 'Room') return roomLabel(text('name'), text('kind') ?? 'room')
  if (label === 'Fact') return `${text('slot') ?? 'fact'}: ${text('text') ?? ''}`
  if (label === 'Episode' || label === 'Post') return text('text') ?? text('key') ?? label
  return text('name') ?? text('handle') ?? text('title') ?? text('key') ?? label
}

function propsLine(p: Record<string, unknown>): string {
  return Object.entries(p)
    .filter(([k, v]) => k !== 'embedding' && v !== null && v !== undefined && typeof v !== 'object')
    .slice(0, 8)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(', ')
}

export async function cypherBlock(read: Ask, conn: Connection | null, cypher: string, throughSeq: number | null): Promise<SubgraphAnswer> {
  if (!conn) return { ok: false, code: 'relateMachineReadOnly', problem: 'a Cypher view needs the graph connection to check the query reads only' }
  let answer: { rows: Record<string, unknown>[]; truncated: boolean }
  try {
    answer = await readOnlyGraphRows(read, conn, cypher, {})
  } catch (error) {
    if (error instanceof GraphReadOnly) return { ok: false, code: 'relateMachineReadOnly', problem: error.message }
    throw error
  }
  const rows = answer.rows.slice(0, MACHINE_LIMITS.cypherRows)
  const nodes = new Map<string, GraphNode>()
  const edges = new Map<string, GraphEdge>()
  for (const row of rows) collect(row, nodes, edges)
  if (!nodes.size) return { ok: false, code: 'relateMachineNoMatch', problem: `the query returned ${rows.length} row${rows.length === 1 ? '' : 's'} and no nodes: return nodes, relationships or paths (RETURN n, r, m or RETURN p)` }
  const kept = [...nodes.values()].slice(0, MACHINE_LIMITS.states)
  const ids = new Map(kept.map((n, i) => [n.elementId, `n${i + 1}`]))
  const states: MachineState[] = []
  for (const n of kept) {
    const label = n.labels[0] ?? 'Node'
    const p = n.properties
    const key = typeof p.key === 'string' ? p.key : null
    const facts = label === 'Identity' && key ? await factsFor(read, [key], (p.personId as string | null) ?? null) : []
    const quotes: MachineQuote[] = label === 'Episode' && typeof p.text === 'string' ? [{ who: p.fromOwner === true ? 'You' : typeof p.sender === 'string' ? p.sender : 'someone in the chat', text: clip(p.text, MACHINE_LIMITS.quote), at: isoMs(p.at), ...(typeof p.platform === 'string' ? { platform: p.platform } : {}) }] : []
    const at = num(p.lastAtMs) ?? isoMs(p.at) ?? isoMs(p.validFrom)
    states.push({ id: ids.get(n.elementId)!, label: clip(nodeLabel(n), 28), note: clip(`${n.labels.join(', ')}${typeof p.platform === 'string' ? ` on ${p.platform}` : ''}`, MACHINE_LIMITS.note), kind: label, tone: LABEL_TONES[label] ?? 'gray', visited: true, ...(typeof p.platform === 'string' ? { platform: p.platform } : {}), ...(at ? { at } : {}), explain: clip(`${nodeLabel(n)}. ${propsLine(p)}`, MACHINE_LIMITS.explain), details: Object.entries(p).filter(([k, v]) => k !== 'embedding' && v !== null && typeof v !== 'object').slice(0, MACHINE_LIMITS.details).map(([k, v]) => ({ label: clip(k, 40), value: clip(String(v), MACHINE_LIMITS.note) || '-' })), ...(quotes.length ? { quotes } : {}), ...(facts.length ? { facts: facts.slice(0, MACHINE_LIMITS.personFacts) } : {}) })
  }
  const transitions: MachineTransition[] = [...edges.values()]
    .filter((e) => ids.has(e.startElementId) && ids.has(e.endElementId))
    .slice(0, MACHINE_LIMITS.transitions)
    .map((e, i) => {
      const count = num(e.properties.messages) ?? num(e.properties.times)
      const at = num(e.properties.lastAtMs) ?? num(e.properties.firstAtMs) ?? isoMs(e.properties.lastSeenAt)
      return { id: `e${i + 1}`, from: ids.get(e.startElementId)!, to: ids.get(e.endElementId)!, event: clip(`${e.type}${count ? ` ×${count}` : ''}`, MACHINE_LIMITS.event), ...(at ? { at } : {}), ...(count ? { count } : {}), taken: true, ...(propsLine(e.properties) ? { note: clip(propsLine(e.properties), MACHINE_LIMITS.note) } : {}) }
    })
  if (states.length) states[0].current = true
  const summary = `The query drew ${kept.length} of ${nodes.size} node${nodes.size === 1 ? '' : 's'} and ${transitions.length} of ${edges.size} relationship${edges.size === 1 ? '' : 's'} from ${rows.length} row${rows.length === 1 ? '' : 's'}${answer.truncated ? ` (capped at ${MACHINE_LIMITS.cypherRows} rows)` : ''}${through(throughSeq)}`
  return { ok: true, block: { type: MACHINE_BLOCK, title: 'Cypher subgraph', view: 'cypher', summary, states, transitions } }
}

export const isSubgraphView = (view: string): view is SubgraphView => view === 'room' || view === 'server' || view === 'cypher'
