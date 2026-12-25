import type { Database, Statement } from 'bun:sqlite'
import { hatedNames } from '../../people/hated/index'
import { readBlobBytes } from '../../storage/platform/index'
import { placeNameOf } from '../../storage/platform/helpers/places'
import { chatIdOf } from '../../storage/platform/helpers/ids'
import { channelWordsOf, lastWordOf, waitingOf } from '../../inbox/lastWord/index'
import type { LastWord } from '../../inbox/lastWord/index'
import { rankOwed } from '../../inbox/owed/index'
import type { OwedTier } from '../../inbox/owed/index'
import { MONEY_TOPIC, readMoneyUnanswered } from '../../inbox/money/index'
import type { MoneyFlag } from '../../inbox/money/index'
import { contentOf } from '../../media/content/index'
import { contentWords } from '../../media/content/words'
import { placeholderKind } from '../../media/livePicture/helpers'
import { picturePathOf } from '../../media/livePicture/kept'
import { AVATAR_TYPES } from '../../inbox/profiles/types'
import { logDbMemoryStore } from '../helpers/store'
import { matchesQuery, regionsOf } from './helpers/index'
import { FACT_TITLES, FACT_TOPICS, MEDIA_TOPICS, MEDIA_WORDS, OWNER_SLOTS, LOG_MAP_GROUPING_WORDS, LOG_MAP_LIMITS, LOG_MAP_OWN_APP, NOTE_TOPICS, CHAT_TOPIC } from './types'
import { fitsSlot } from '../../people/facts/helpers/promise'
import type { LogMap, LogMapAsk, LogMapGrouping, LogMapItem, LogMapLine, PersonThread, PersonThreadAsk, ChatThreadAsk } from './types'
import { MEMORY_TOPICS_STATE } from '../topics/types'
import { getState } from '../../storage/state/index'
import { isXConversationId, personKeyOf } from '../../twitter/dm/person/client'
import type { MemoryTopics } from '../topics/types'

interface FactLine {
  factId: string
  platform: string | null
  slot: string
  text: string
  quote: string
  sourceMessageKeys: string | null
  validFrom: string
  personName: string | null
  handle: string | null
  displayName: string | null
  ring: number | null
  avatarHash: string | null
}

interface MediaLine {
  id: number
  platform: string
  kind: string
  name: string
  description: string
  createdAt: string
  describedAt: string | null
  chatId: number | string | null
  chatName: string | null
  chatKind: string | null
  account: string | null
  conversationId: string | null
}

interface ChatLine {
  messageKey: string
  senderLabel: string | null
  fromOwner: number
  text: string | null
  sentAtMs: number | null
  avatarHash: string | null
  personName: string | null
  displayName: string | null
  handle: string | null
}

interface ChatSpot {
  chatId: number | string
  sentAtMs: number | null
  name: string | null
  kind: string | null
  platform: string
  account: string
  conversationId: string
}

const APP_WORDS: Readonly<Record<string, string>> = { twitter: 'X', discord: 'Discord', instagram: 'Instagram', slack: 'Slack', linkedin: 'LinkedIn', reddit: 'Reddit', facebook: 'Facebook', tiktok: 'TikTok', youtube: 'YouTube', fiverr: 'Fiverr', gmail: 'Gmail', local: 'This computer' }

const cut = (text: string, most: number): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > most ? `${flat.slice(0, most - 1).trimEnd()}…` : flat
}

const said = (description: string): string => description.replace(/^\s*(image|meme|gif|video|audio|file)\s*:\s*/i, '').replace(/^(this|the) (image|picture|photo|screenshot|video|meme) (appears to be|shows|is|depicts)\s+/i, '').replace(/^./, (first) => first.toUpperCase())

const appOf = (platform: string | null): string => (platform ? (APP_WORDS[platform] ?? platform) : 'Across apps')

const nameKey = (value: string | null): string => (value ?? '').trim().replace(/^@/, '').toLowerCase()

function tableExists(handle: Database, name: string): boolean {
  return Boolean(handle.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))
}

function countOf(handle: Database, sql: string): number {
  return (handle.prepare(sql).get() as { n: number } | null)?.n ?? 0
}

function firstKey(keys: string | null): string | null {
  try {
    const first = (JSON.parse(keys ?? '[]') as unknown[])[0]
    return typeof first === 'string' ? first : null
  } catch {
    return null
  }
}

interface ChatRoom {
  platform: string
  account: string
}

const prepared = new WeakMap<Database, Map<string, Statement>>()

function stmt(handle: Database, sql: string): Statement {
  let kept = prepared.get(handle)
  if (!kept) prepared.set(handle, (kept = new Map()))
  let found = kept.get(sql)
  if (!found) kept.set(sql, (found = handle.prepare(sql)))
  return found
}

const READABLE = /[\p{L}\p{N}]/u

const readableName = (...names: (string | null | undefined)[]): string | null => {
  const cleaned = names.map((name) => name?.replace(/^@/, '').trim() ?? '').filter(Boolean)
  return cleaned.find((name) => READABLE.test(name)) ?? cleaned[0] ?? null
}

const linkedPerson = (handle: Database, identity: string, sender: { platform: string; userId: string }): string =>
  tableExists(handle, 'identityLinks')
    ? ` LEFT JOIN identityLinks k ON k.platform = ${sender.platform} AND k.userId = ${sender.userId} AND k.revokedAt IS NULL LEFT JOIN persons p ON p.personId = COALESCE(k.personId, ${identity}.personId)`
    : ` LEFT JOIN persons p ON p.personId = ${identity}.personId`

function namedIn(handle: Database, room: ChatRoom | null, text: string): string {
  if (!room || !text.includes('<')) return text
  return text
    .replace(/<#(\d{5,25})>/g, (_tag, id: string) => {
      const place = placeNameOf(handle, room.platform, room.account, id)
      return place ? place.replace(/^.* #/, '#') : '#channel'
    })
    .replace(/<@!?(\d{5,25})>/g, (_tag, id: string) => {
      const known = handle.prepare(`SELECT i.displayName AS displayName, i.handle AS handle, p.name AS name FROM identities i${linkedPerson(handle, 'i', { platform: 'i.platform', userId: 'i.userId' })} WHERE i.platform = ? AND i.userId = ?`).get(room.platform, id) as { displayName: string | null; handle: string | null; name: string | null } | null
      return `@${readableName(known?.name, known?.displayName, known?.handle) ?? 'someone'}`
    })
    .replace(/<@&\d{5,25}>/g, '@role')
    .replace(/<a?:([A-Za-z0-9_]{1,40}):\d{5,25}>/g, ':$1:')
}

const linePick = (handle: Database): string =>
  `SELECT m.messageKey AS messageKey, m.senderLabel AS senderLabel, m.fromOwner AS fromOwner, m.text AS text, m.sentAtMs AS sentAtMs, ${tableExists(handle, 'identityProfiles') ? 'a.avatarHash' : 'NULL'} AS avatarHash, p.name AS personName, i.displayName AS displayName, i.handle AS handle FROM messages m LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId${linkedPerson(handle, 'i', { platform: 'm.senderPlatform', userId: 'm.senderUserId' })}${tableExists(handle, 'identityProfiles') ? ' LEFT JOIN identityProfiles a ON a.platform = m.senderPlatform AND a.userId = m.senderUserId' : ''}`

function sentPicture(handle: Database, messageKey: string, text: string): string | null {
  const path = picturePathOf(handle, messageKey)
  if (!path) return null
  if (placeholderKind(text)) return path
  if (!tableExists(handle, 'attachments')) return null
  return handle.prepare("SELECT 1 FROM attachments WHERE messageKey = ? AND kind IN ('image', 'gif', 'video') LIMIT 1").get(messageKey) ? path : null
}

function wordsOf(handle: Database, line: ChatLine): string {
  const { words, parts } = contentOf(handle, line.messageKey, line.text ?? '')
  return contentWords({ text: words, parts })
}

const lineOf = (handle: Database, room: ChatRoom | null, most: number) => (line: ChatLine): LogMapLine => ({ who: line.fromOwner ? null : readableName(line.personName, line.displayName, line.handle, line.senderLabel), mine: Boolean(line.fromOwner), text: cut(namedIn(handle, room, wordsOf(handle, line)), most), at: line.sentAtMs ? new Date(line.sentAtMs).toISOString() : null, avatar: line.fromOwner ? null : line.avatarHash })

function pictured(handle: Database, messageKey: string, text: string | null, line: LogMapLine): LogMapLine {
  const picture = sentPicture(handle, messageKey, text ?? '')
  return picture ? { ...line, picture } : line
}

function holdsSomething(handle: Database): string {
  const files = tableExists(handle, 'attachments') ? ' OR EXISTS (SELECT 1 FROM attachments a WHERE a.messageKey = m.messageKey)' : ''
  const known = tableExists(handle, 'events') ? " OR EXISTS (SELECT 1 FROM events e WHERE e.messageKey = m.messageKey AND json_valid(e.payload) AND json_type(e.payload, '$.content') = 'array')" : ''
  return `(m.text != ''${files}${known})`
}

function linesAround(handle: Database, chatId: number | string | null, atMs: number | null, room: ChatRoom | null): LogMapLine[] {
  if (chatId === null || atMs === null || !Number.isFinite(atMs) || !tableExists(handle, 'messages')) return []
  const picked = linePick(handle)
  const held = holdsSomething(handle)
  const before = stmt(handle, `${picked} WHERE m.chatId = ? AND m.sentAtMs <= ? AND ${held} ORDER BY m.sentAtMs DESC LIMIT ?`).all(chatId, atMs, LOG_MAP_LIMITS.linesBefore) as ChatLine[]
  const after = stmt(handle, `${picked} WHERE m.chatId = ? AND m.sentAtMs > ? AND ${held} ORDER BY m.sentAtMs ASC LIMIT ?`).all(chatId, atMs, LOG_MAP_LIMITS.linesAfter) as ChatLine[]
  return [...before.reverse(), ...after].map((row) => ({ ...lineOf(handle, room, LOG_MAP_LIMITS.threadLine)(row), ...(room ? { platform: room.platform } : {}) }))
}

interface KnownIdentity {
  platform: string
  userId: string
  handle: string | null
  displayName: string | null
  personName: string | null
  personId: string | number | null
}

interface DirectChat {
  chatId: number | string
  platform: string
  account: string
  conversationId: string
  lastAtMs: number | null
  total: number
}

function identitiesNamed(handle: Database, wanted: string, platform: string | null): KnownIdentity[] {
  const picked = `SELECT i.platform AS platform, i.userId AS userId, i.handle AS handle, i.displayName AS displayName, p.name AS personName, p.personId AS personId FROM identities i${linkedPerson(handle, 'i', { platform: 'i.platform', userId: 'i.userId' })}`
  const onPlatform = platform ? ' AND i.platform = ?' : ''
  const exact = handle.prepare(`${picked} WHERE (lower(p.name) = ? OR lower(i.displayName) = ? OR lower(replace(i.handle, '@', '')) = ?)${onPlatform} LIMIT ?`).all(wanted, wanted, wanted, ...(platform ? [platform] : []), LOG_MAP_LIMITS.threadMatches) as KnownIdentity[]
  const samePerson = [...new Set(exact.map((each) => each.personId).filter((id) => id !== null && id !== undefined).map(String))]
  const rest = samePerson.length
    ? (handle.prepare(`${picked} WHERE p.personId IN (${samePerson.map(() => '?').join(', ')})${onPlatform} LIMIT ?`).all(...samePerson, ...(platform ? [platform] : []), LOG_MAP_LIMITS.threadMatches) as KnownIdentity[])
    : []
  const met = new Map<string, KnownIdentity>()
  for (const each of [...exact, ...rest]) if (!met.has(`${each.platform}:${each.userId}`)) met.set(`${each.platform}:${each.userId}`, each)
  if (met.size) return [...met.values()]
  const close = `%${wanted.replace(/[%_]/g, '')}%`
  return handle.prepare(`${picked} WHERE (lower(p.name) LIKE ? OR lower(i.displayName) LIKE ? OR lower(i.handle) LIKE ?)${onPlatform} LIMIT ?`).all(close, close, close, ...(platform ? [platform] : []), LOG_MAP_LIMITS.threadMatches) as KnownIdentity[]
}

function directChatOf(handle: Database, identity: KnownIdentity): DirectChat | null {
  return (handle.prepare("SELECT c.chatId AS chatId, c.platform AS platform, c.account AS account, c.conversationId AS conversationId, MAX(m.sentAtMs) AS lastAtMs, (SELECT COUNT(*) FROM messages n WHERE n.chatId = c.chatId) AS total FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE c.kind = 'dm' AND m.senderPlatform = ? AND m.senderUserId = ? AND m.fromOwner = 0 GROUP BY c.chatId ORDER BY lastAtMs DESC LIMIT 1").get(identity.platform, identity.userId) as DirectChat | null) ?? null
}

export function personThreadOf(handle: Database, ask: PersonThreadAsk): PersonThread | null {
  const wanted = nameKey(ask.person).slice(0, LOG_MAP_LIMITS.person)
  if (!wanted || !tableExists(handle, 'messages') || !tableExists(handle, 'identities') || !tableExists(handle, 'chats')) return null
  if (hatedNow(handle).has(wanted)) return null
  const found = identitiesNamed(handle, wanted, ask.platform?.trim().toLowerCase() || null)
    .map((identity) => ({ identity, chat: directChatOf(handle, identity) }))
    .filter((each): each is { identity: KnownIdentity; chat: DirectChat } => each.chat !== null)
    .sort((a, b) => (b.chat.lastAtMs ?? 0) - (a.chat.lastAtMs ?? 0))
  if (!found.length) return null
  const onEach = new Map<string, (typeof found)[number]>()
  for (const each of found) if (!onEach.has(each.chat.platform)) onEach.set(each.chat.platform, each)
  const parts = [...onEach.values()].slice(0, LOG_MAP_LIMITS.threadApps)
  const { identity, chat } = parts[0]
  const person = readableName(identity.personName, identity.displayName, identity.handle) ?? ask.person.trim()
  if (hatedNow(handle).has(nameKey(person))) return null
  const most = Math.max(1, Math.ceil(LOG_MAP_LIMITS.threadLines / parts.length))
  const lines = parts
    .flatMap((part) => (handle.prepare(`${linePick(handle)} WHERE m.chatId = ? AND ${holdsSomething(handle)} ORDER BY m.sentAtMs DESC LIMIT ?`).all(part.chat.chatId, most) as ChatLine[]).map((line) => ({ ...pictured(handle, line.messageKey, line.text, lineOf(handle, part.chat, LOG_MAP_LIMITS.threadLine)(line)), platform: part.chat.platform, messageKey: line.messageKey })))
    .sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const facts = tableExists(handle, 'personFacts')
    ? (handle.prepare('SELECT slot, text, quote FROM personFacts WHERE platform = ? AND userId = ? AND closedAt IS NULL ORDER BY validFrom DESC LIMIT ?').all(identity.platform, identity.userId, LOG_MAP_LIMITS.threadFacts) as { slot: string; text: string; quote: string }[]).filter((f) => fitsSlot(f.slot, f.quote || f.text))
    : []
  const avatar = tableExists(handle, 'identityProfiles') ? ((handle.prepare('SELECT avatarHash FROM identityProfiles WHERE platform = ? AND userId = ?').get(identity.platform, identity.userId) as { avatarHash: string | null } | null)?.avatarHash ?? null) : null
  return {
    person,
    app: appOf(chat.platform),
    platform: chat.platform,
    account: chat.account,
    conversationId: chat.conversationId,
    avatar,
    lines,
    facts: facts.map((fact) => ({ slot: fact.slot, title: FACT_TITLES[fact.slot]?.(person) ?? person, text: cut(fact.text, LOG_MAP_LIMITS.preview) })),
    total: parts.reduce((sum, part) => sum + part.chat.total, 0),
    rev: parts.map((part) => `${part.chat.chatId}:${part.chat.total}:${part.chat.lastAtMs ?? 0}`).join('|'),
    platforms: parts.map((part) => part.chat.platform),
    alsoOn: parts.slice(1).map((part) => appOf(part.chat.platform)),
  }
}

export interface FaceAsk {
  person: string
  platform?: string | null
  userId?: string | null
}

interface FaceRow {
  platform: string
  userId: string
  avatarHash: string | null
}

const pictureBytes = (bytes: Uint8Array | null): boolean => Boolean(bytes?.length) && AVATAR_TYPES.some(([, magic]) => magic.every((byte, index) => bytes?.[index] === byte))

export function savedFaceOf(handle: Database, ask: FaceAsk): string | null {
  if (!tableExists(handle, 'identities') || !tableExists(handle, 'identityProfiles')) return null
  const platform = ask.platform?.trim().toLowerCase() || null
  const userId = ask.userId?.replace(/^@/, '').trim() || null
  const wanted = nameKey(ask.person).slice(0, LOG_MAP_LIMITS.person)
  if (!userId && !wanted) return null
  const picked = `SELECT i.platform AS platform, i.userId AS userId, a.avatarHash AS avatarHash FROM identities i LEFT JOIN identityProfiles a ON a.platform = i.platform AND a.userId = i.userId${linkedPerson(handle, 'i', { platform: 'i.platform', userId: 'i.userId' })}`
  const rows = (userId
    ? handle.prepare(`${picked} WHERE i.userId = ?${platform ? ' AND i.platform = ?' : ''}`).all(userId, ...(platform ? [platform] : []))
    : handle.prepare(`${picked} WHERE (lower(replace(i.handle, '@', '')) = ? OR lower(i.displayName) = ? OR lower(p.name) = ?)${platform ? ' AND i.platform = ?' : ''}`).all(wanted, wanted, wanted, ...(platform ? [platform] : []))) as FaceRow[]
  const found = [...new Map(rows.map((row) => [`${row.platform}:${row.userId}`, row])).values()]
  if (found.length !== 1 || !found[0].avatarHash) return null
  return pictureBytes(readBlobBytes(handle, found[0].avatarHash)) ? found[0].avatarHash : null
}

export function chatThreadOf(handle: Database, ask: ChatThreadAsk): PersonThread | null {
  if (!ask.conversationId.trim() || !tableExists(handle, 'messages') || !tableExists(handle, 'chats')) return null
  const where = ['c.conversationId = ?', ...(ask.platform ? ['c.platform = ?'] : []), ...(ask.account ? ['c.account = ?'] : [])].join(' AND ')
  const chat = handle.prepare(`SELECT c.chatId AS chatId, c.platform AS platform, c.account AS account, c.conversationId AS conversationId, c.kind AS kind, c.name AS name, (SELECT MAX(m.sentAtMs) FROM messages m WHERE m.chatId = c.chatId) AS lastAtMs, (SELECT COUNT(*) FROM messages n WHERE n.chatId = c.chatId) AS total FROM chats c WHERE ${where} ORDER BY lastAtMs DESC LIMIT 1`).get(ask.conversationId.trim(), ...(ask.platform ? [ask.platform.toLowerCase()] : []), ...(ask.account ? [ask.account] : [])) as (DirectChat & { kind: string | null; name: string | null }) | null
  if (!chat) return null
  const hated = hatedNow(handle)
  const rows = handle.prepare(`${linePick(handle)} WHERE m.chatId = ? AND ${holdsSomething(handle)} ORDER BY m.sentAtMs DESC LIMIT ?`).all(chat.chatId, LOG_MAP_LIMITS.threadLines) as ChatLine[]
  const lines = rows.reverse().map((row) => pictured(handle, row.messageKey, row.text, lineOf(handle, chat, LOG_MAP_LIMITS.threadLine)(row))).filter((line) => !line.who || !hated.has(nameKey(line.who)))
  const group = chat.kind !== 'dm'
  const person = group ? (roomNameOf(handle, chat.kind, chat.name, chat) ?? 'A group chat') : (lines.find((line) => !line.mine && line.who)?.who ?? chat.name ?? 'Someone')
  if (!group && hated.has(nameKey(person))) return null
  return {
    person,
    app: appOf(chat.platform),
    platform: chat.platform,
    account: chat.account,
    conversationId: chat.conversationId,
    avatar: group ? null : (lines.find((line) => !line.mine)?.avatar ?? null),
    lines,
    facts: [],
    total: chat.total,
    rev: `${chat.chatId}:${chat.total}:${chat.lastAtMs ?? 0}`,
    group,
  }
}

const SPOT_SQL = 'SELECT m.messageKey AS messageKey, m.chatId AS chatId, m.sentAtMs AS sentAtMs, c.name AS name, c.kind AS kind, c.platform AS platform, c.account AS account, c.conversationId AS conversationId FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.messageKey IN ('
const SPOT_CHUNK = 400

function spotOf(handle: Database, messageKey: string | null): ChatSpot | null {
  if (!messageKey || !tableExists(handle, 'messages')) return null
  return spotsOf(handle, [messageKey]).get(messageKey) ?? null
}

function spotsOf(handle: Database, keys: readonly string[]): Map<string, ChatSpot> {
  const spots = new Map<string, ChatSpot>()
  if (!keys.length || !tableExists(handle, 'messages')) return spots
  for (let i = 0; i < keys.length; i += SPOT_CHUNK) {
    const part = keys.slice(i, i + SPOT_CHUNK)
    const rows = stmt(handle, `${SPOT_SQL}${part.map(() => '?').join(', ')})`).all(...part) as (ChatSpot & { messageKey: string })[]
    for (const row of rows) spots.set(row.messageKey, row)
  }
  return spots
}

const placeNames = new WeakMap<Database, Map<string, string | null>>()

function placeNameKept(handle: Database, platform: string, account: string, conversationId: string): string | null {
  let kept = placeNames.get(handle)
  if (!kept) placeNames.set(handle, (kept = new Map()))
  const key = `${platform}\u0000${account}\u0000${conversationId}`
  if (!kept.has(key)) kept.set(key, placeNameOf(handle, platform, account, conversationId))
  return kept.get(key) ?? null
}

function roomNameOf(handle: Database, kind: string | null, name: string | null, room: (ChatRoom & { conversationId: string }) | null): string | null {
  if (!kind || kind === 'dm') return null
  const placed = room ? placeNameKept(handle, room.platform, room.account, room.conversationId) : null
  return placed ?? name ?? (kind === 'group' ? 'a group chat' : 'a channel')
}

const placeOf = (person: string | null, roomName: string | null, app: string): string => (roomName ? `In ${roomName} on ${app}` : person ? `Your chat with ${person} on ${app}` : `A chat on ${app}`)

export function noteItems(handle: Database): LogMapItem[] {
  if (!tableExists(handle, 'kbArticles')) return []
  return logDbMemoryStore(handle)
    .list()
    .map((article) => ({ id: `note:${article.key}`, kind: 'note' as const, title: cut(article.title || article.key, LOG_MAP_LIMITS.title), preview: cut(article.body, LOG_MAP_LIMITS.preview), body: cut(article.body, LOG_MAP_LIMITS.body), at: article.syncedAt || null, topic: NOTE_TOPICS[article.kind] ?? 'Notes', app: LOG_MAP_OWN_APP, person: null, ring: null, source: article.source || article.key, mine: false, lines: [], avatar: null }))
}

export function factItems(handle: Database, most: number, slots: readonly string[] | null = null, withLines: boolean = true, words: readonly string[] = []): LogMapItem[] {
  if (!tableExists(handle, 'personFacts') || !tableExists(handle, 'identityProfiles')) return []
  const onlySlots = slots?.length ? ` AND f.slot IN (${slots.map(() => '?').join(', ')})` : ''
  const onlyWords = words.map(() => " AND lower(coalesce(f.text, '') || ' ' || coalesce(f.quote, '') || ' ' || coalesce(p.name, '') || ' ' || coalesce(i.handle, '') || ' ' || coalesce(i.displayName, '')) LIKE ?").join('')
  const rows = (handle.prepare(`SELECT f.factId AS factId, f.platform AS platform, f.slot AS slot, f.text AS text, f.quote AS quote, f.sourceMessageKeys AS sourceMessageKeys, f.validFrom AS validFrom, p.name AS personName, i.handle AS handle, i.displayName AS displayName, r.ring AS ring, a.avatarHash AS avatarHash FROM personFacts f LEFT JOIN persons p ON p.personId = f.personId LEFT JOIN identities i ON i.platform = f.platform AND i.userId = f.userId LEFT JOIN networkRings r ON r.platform = f.platform AND r.userId = f.userId LEFT JOIN identityProfiles a ON a.platform = f.platform AND a.userId = f.userId WHERE f.closedAt IS NULL${onlySlots}${onlyWords} ORDER BY f.validFrom DESC LIMIT ?`).all(...(slots?.length ? slots : []), ...words.map((word) => `%${word.replace(/[%_]/g, '')}%`), most) as FactLine[]).filter((row) => fitsSlot(row.slot, row.quote || row.text))
  const spots = spotsOf(handle, rows.map((row) => firstKey(row.sourceMessageKeys)).filter((key): key is string => Boolean(key)))
  return rows.map((row) => {
    const key = `${row.factId}:${withLines ? 1 : 0}:${row.validFrom ?? ''}`
    const known = builtFacts.get(key)
    if (known) return known
    const built = factItem(handle, row, withLines, spots.get(firstKey(row.sourceMessageKeys) ?? '') ?? null)
    if (builtFacts.size >= LOG_MAP_LIMITS.builtFacts) builtFacts.delete(builtFacts.keys().next().value as string)
    builtFacts.set(key, built)
    return built
  })
}

const builtFacts = new Map<string, LogMapItem>()

function factItem(handle: Database, row: FactLine, withLines: boolean, spot: ChatSpot | null = spotOf(handle, firstKey(row.sourceMessageKeys))): LogMapItem {
  const app = appOf(row.platform)
  const person = row.personName || row.displayName || row.handle?.replace(/^@/, '') || (spot?.kind === 'dm' ? spot.name : null) || null
  const titled = person ? FACT_TITLES[row.slot] : undefined
  const named = spot ? roomNameOf(handle, spot.kind, spot.name, spot) : null
  const sameAsThem = (name: string) => [row.personName, row.displayName, row.handle?.replace(/^@/, '')].some((each) => each && each.trim().toLowerCase() === name.trim().toLowerCase())
  const roomName = named && !sameAsThem(named) ? named : null
  const about = person && titled ? `${titled(person)}${roomName ? ` in ${roomName}` : ''}` : roomName ? `In ${roomName}` : ''
  const words = namedIn(handle, spot, row.text || row.quote || '')
  return { id: `fact:${row.factId}`, kind: 'fact' as const, title: cut(words, LOG_MAP_LIMITS.title), preview: cut(about || words, LOG_MAP_LIMITS.preview), body: cut(row.quote ? `${row.text} They said: "${row.quote}"` : row.text, LOG_MAP_LIMITS.body), at: row.validFrom || null, topic: FACT_TOPICS[row.slot] ?? 'Facts', slot: row.slot, app, person, ring: row.ring, source: placeOf(person, roomName, app), mine: OWNER_SLOTS.has(row.slot), lines: withLines ? linesAround(handle, spot?.chatId ?? null, spot?.sentAtMs ?? null, spot) : [], avatar: row.avatarHash }
}

export function mediaItems(handle: Database, most: number): LogMapItem[] {
  if (!tableExists(handle, 'media')) return []
  const rows = handle.prepare("SELECT m.id AS id, m.platform AS platform, m.kind AS kind, m.name AS name, m.description AS description, m.createdAt AS createdAt, m.describedAt AS describedAt, c.chatId AS chatId, m.account AS account, m.conversationId AS conversationId, c.name AS chatName, c.kind AS chatKind FROM media m LEFT JOIN chats c ON c.platform = m.platform AND c.account = m.account AND c.conversationId = m.conversationId WHERE m.status = 'described' AND m.description IS NOT NULL AND m.description != '' ORDER BY m.id DESC LIMIT ?").all(most) as MediaLine[]
  return rows.map((row) => {
    const person = row.chatKind === 'dm' ? row.chatName : null
    const app = appOf(row.platform)
    const word = MEDIA_WORDS[row.kind] ?? 'File'
    const room = row.account && row.conversationId ? { platform: row.platform, account: row.account, conversationId: row.conversationId } : null
    const roomName = roomNameOf(handle, row.chatKind, row.chatName, room)
    const where = roomName ? `in ${roomName}` : person ? `in your chat with ${person}` : `on ${app}`
    const at = row.createdAt || row.describedAt
    return { id: `media:${row.id}`, kind: 'media' as const, title: cut(`${word} ${where}`, LOG_MAP_LIMITS.title), preview: cut(said(row.description), LOG_MAP_LIMITS.preview), body: cut(said(row.description), LOG_MAP_LIMITS.body), at, topic: MEDIA_TOPICS[row.kind] ?? 'Files', app, person, ring: null, source: placeOf(person, roomName, app), mine: false, lines: linesAround(handle, row.chatId, at ? Date.parse(at) : null, room), avatar: null }
  })
}

export const WAITING_TOPIC = 'Waiting on you'

export function waitingItems(handle: Database, most: number): LogMapItem[] {
  if (!tableExists(handle, 'messages') || !tableExists(handle, 'chats')) return []
  let words: LastWord[] = []
  try {
    words = rankOwed(waitingOf([...lastWordOf({}, handle), ...channelWordsOf({}, handle)]).waiting)
  } catch {
    return []
  }
  const money = moneyItems(handle)
  return [...money, ...words.slice(0, Math.max(0, most - money.length)).map((w) => {
    const app = appOf(w.platform)
    const conversationId = w.conversationIds[0] ?? ''
    const room = { platform: w.platform, account: w.account, conversationId }
    const tier = w.owed?.tier ?? 'waiting'
    const atMs = Date.parse(w.owed?.at ?? w.lastAt)
    const place = w.place ?? (w.kind === 'dm' ? null : w.with)
    const person = w.kind === 'dm' ? w.with : (w.owed?.who ?? null)
    const said = w.owed?.said ?? w.lastText
    const title = tier === 'asked' ? (w.kind === 'dm' ? `${w.with} asked you` : `${w.owed?.who ?? 'Someone'} named you in ${place ?? app}`) : tier === 'waiting' ? `Waiting on ${w.with}` : tier === 'chatter' ? `Talk in ${place ?? w.with}` : `${w.with}: ${w.owed?.why ?? 'a notice'}`
    return { id: `chat:${w.platform}:${conversationId}`, kind: 'chat' as const, title: cut(title, LOG_MAP_LIMITS.title), preview: cut(said, LOG_MAP_LIMITS.preview), body: cut(said, LOG_MAP_LIMITS.body), at: Number.isFinite(atMs) ? new Date(atMs).toISOString() : null, topic: OWED_TOPIC[tier], app, person, ring: null, source: placeOf(person, place, app), mine: false, lines: linesAround(handle, chatIdOf(w.platform, w.account, conversationId), Number.isFinite(atMs) ? atMs : null, room), avatar: null, chat: room }
  })]
}

function moneyItems(handle: Database): LogMapItem[] {
  let flags: MoneyFlag[] = []
  try {
    flags = readMoneyUnanswered({}, handle)
  } catch {
    return []
  }
  return flags.map((m) => {
    const app = appOf(m.platform)
    const conversationId = m.conversationIds[0] ?? ''
    const room = { platform: m.platform, account: m.account, conversationId }
    const atMs = Date.parse(m.at)
    const title = `${m.with}: ${m.amount ? `${m.amount}, ` : ''}${m.quietDays} days unanswered`
    return { id: `chat:${m.platform}:${conversationId}`, kind: 'chat' as const, title: cut(title, LOG_MAP_LIMITS.title), preview: cut(m.asked, LOG_MAP_LIMITS.preview), body: cut(m.asked, LOG_MAP_LIMITS.body), at: Number.isFinite(atMs) ? new Date(atMs).toISOString() : null, topic: MONEY_TOPIC, app, person: m.with, ring: null, source: placeOf(m.with, null, app), mine: true, lines: linesAround(handle, chatIdOf(m.platform, m.account, conversationId), Number.isFinite(atMs) ? atMs : null, room), avatar: null, chat: room }
  })
}

export const OWED_TOPIC: Record<OwedTier, string> = { asked: 'Asked you', waiting: WAITING_TOPIC, chatter: 'Group talk', noise: 'Bots and links' }

interface ChatChunkRow {
  platform: string
  account: string
  conversationId: string
  withWho: string
  at: string | null
  text: string
}

interface ChatLineRow {
  platform: string
  account: string
  conversationId: string
  senderLabel: string | null
  fromOwner: number
  text: string
  sentAtMs: number | null
}

const mergeKeyOf = (platform: string, conversationId: string): string => (platform === 'twitter' && isXConversationId(conversationId) ? personKeyOf(conversationId) : conversationId)

export function chatItems(handle: Database, words: string, most: number): LogMapItem[] {
  const cap = Math.min(most, LOG_MAP_LIMITS.chatMatches)
  const terms = [...new Set(words.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [])]
  if (!cap || !terms.length) return []
  const scan = Math.min(cap * 6, LOG_MAP_LIMITS.chatChunks)
  const held = new Map<string, { platform: string; account: string; mergeKey: string; forms: Map<string, number>; withWho: string; at: string | null; lines: LogMapLine[] }>()
  const seen = new Set<string>()
  const take = (row: { platform: string; account: string; conversationId: string; withWho?: string; at: string | null }, line: LogMapLine): void => {
    const mergeKey = mergeKeyOf(row.platform, row.conversationId)
    const key = `${row.platform}\u0000${row.account}\u0000${mergeKey}`
    const chat = held.get(key) ?? { platform: row.platform, account: row.account, mergeKey, forms: new Map<string, number>(), withWho: row.withWho ?? '[]', at: null, lines: [] }
    chat.forms.set(row.conversationId, (chat.forms.get(row.conversationId) ?? 0) + 1)
    if ((row.at ?? '') > (chat.at ?? '')) chat.at = row.at
    const lineKey = `${key}\u0000${line.mine ? 'me' : line.who ?? ''}\u0000${line.text}`
    if (seen.has(lineKey)) return
    seen.add(lineKey)
    chat.lines.push(line)
    held.set(key, chat)
  }
  if (tableExists(handle, 'searchChunks') && tableExists(handle, 'searchChunksText')) {
    const rows = handle
      .prepare('SELECT c.platform AS platform, c.account AS account, c.conversationId AS conversationId, c.withWho AS withWho, c.at AS at, c.text AS text FROM searchChunksText JOIN searchChunks c ON c.rowId = searchChunksText.rowid WHERE searchChunksText MATCH ? ORDER BY searchChunksText.rank LIMIT ?')
      .all(terms.map((term) => `"${term}"`).join(' OR '), scan) as ChatChunkRow[]
    for (const row of rows) {
      for (const line of row.text.split('\n')) {
        const lowered = line.toLowerCase()
        if (!terms.some((term) => lowered.includes(term))) continue
        const spoken = line.match(/^@([^:]+):\s*([\s\S]*)$/)
        const speaker = spoken?.[1]?.trim() ?? null
        const mine = Boolean(speaker) && speaker!.toLowerCase() === row.account.toLowerCase()
        take(row, { who: speaker && !mine ? speaker : null, mine, text: cut(spoken?.[2] ?? line, LOG_MAP_LIMITS.line), at: null, avatar: null })
      }
    }
  }
  if (held.size < cap && tableExists(handle, 'messages') && tableExists(handle, 'chats')) {
    const said = terms.map(() => 'lower(m.text) LIKE ?').join(' OR ')
    const rows = handle
      .prepare(`SELECT c.platform AS platform, c.account AS account, c.conversationId AS conversationId, m.senderLabel AS senderLabel, m.fromOwner AS fromOwner, m.text AS text, m.sentAtMs AS sentAtMs FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.text IS NOT NULL AND m.text != '' AND (${said}) ORDER BY m.sentAtMs DESC LIMIT ?`)
      .all(...terms.map((term) => `%${term}%`), scan) as ChatLineRow[]
    for (const row of rows) {
      const at = row.sentAtMs ? new Date(row.sentAtMs).toISOString() : null
      take({ ...row, at }, { who: row.fromOwner ? null : readableName(row.senderLabel), mine: Boolean(row.fromOwner), text: cut(row.text, LOG_MAP_LIMITS.line), at, avatar: null })
    }
  }
  const known = tableExists(handle, 'chats') ? handle.prepare('SELECT name AS name, kind AS kind FROM chats WHERE platform = ? AND account = ? AND conversationId = ? LIMIT 1') : null
  return [...held.values()]
    .filter((chat) => chat.lines.length)
    .sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
    .slice(0, cap)
    .map((chat) => {
      const conversationId = [...chat.forms].sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...chat.forms.keys()][0] ?? chat.mergeKey
      const meta = known ? (known.get(chat.platform, chat.account, conversationId) as { name: string | null; kind: string | null } | null) : null
      let names: string[] = []
      try {
        names = (JSON.parse(chat.withWho) as unknown[]).filter((name): name is string => typeof name === 'string' && Boolean(name))
      } catch {
        names = []
      }
      const person = meta?.kind === 'dm' ? meta.name : null
      const who = person ?? (names.length ? names.slice(0, 2).join(' and ') : null)
      const room = { platform: chat.platform, account: chat.account, conversationId }
      const placeName = roomNameOf(handle, meta?.kind ?? null, meta?.name ?? null, room)
      const roomName = placeName && !/^a (group chat|channel)$/.test(placeName) ? placeName : null
      const app = appOf(chat.platform)
      const lines = chat.lines.slice(0, LOG_MAP_LIMITS.linesBefore)
      const said = (line: LogMapLine): string => `${line.mine ? 'You' : line.who ?? 'They'}: ${line.text}`
      return {
        id: `chat:${chat.platform}:${chat.mergeKey}`,
        kind: 'chat' as const,
        title: cut(roomName ? `Talked in ${roomName}` : who ? `Talked with ${who}` : `Talked on ${app}`, LOG_MAP_LIMITS.title),
        preview: cut(said(lines[0]), LOG_MAP_LIMITS.preview),
        body: cut(lines.map(said).join('\n'), LOG_MAP_LIMITS.body),
        at: chat.at,
        topic: CHAT_TOPIC,
        app,
        person,
        ring: null,
        source: roomName ? placeOf(person, roomName, app) : person ? placeOf(person, null, app) : names.length ? `In your group with ${who} on ${app}` : `A chat on ${app}`,
        mine: false,
        lines,
        avatar: null,
        chat: room,
      }
    })
}

export function findItems(handle: Database, words: string, most: number): LogMapItem[] {
  const wanted = nameKey(words).split(/\s+/).filter(Boolean)
  if (!wanted.length) return []
  const hated = hatedNow(handle)
  const all = [...factItems(handle, most, null, false, wanted), ...noteItems(handle), ...mediaItems(handle, most)]
  const kept = all.filter((item) => {
    if (item.person && hated.has(nameKey(item.person))) return false
    const text = `${item.title} ${item.preview} ${item.body} ${item.person ?? ''} ${item.source}`.toLowerCase()
    return wanted.every((word) => text.includes(word))
  })
  const chats = chatItems(handle, words, most).filter((item) => !item.person || !hated.has(nameKey(item.person)))
  const held = new Set(kept.map((item) => item.id))
  return [...kept, ...chats.filter((item) => !held.has(item.id))].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
}

export function promiseItems(handle: Database, most: number): LogMapItem[] {
  const hated = hatedNow(handle)
  return factItems(handle, most, Object.keys(FACT_TITLES), false).filter((item) => !item.person || !hated.has(nameKey(item.person)))
}

function hatedNow(handle: Database): Set<string> {
  try {
    return hatedNames(handle)
  } catch {
    return new Set()
  }
}

function namedTopics(handle: Database): MemoryTopics | null {
  try {
    return getState<MemoryTopics>(MEMORY_TOPICS_STATE.scope, MEMORY_TOPICS_STATE.key, {}, handle)?.body ?? null
  } catch {
    return null
  }
}

export function logMapOf(handle: Database, ask: LogMapAsk = {}, now: Date = new Date()): LogMap {
  const most = Math.max(1, Math.min(LOG_MAP_LIMITS.maxItems, Math.floor(ask.limit ?? LOG_MAP_LIMITS.items)))
  const query = ask.query?.trim().slice(0, LOG_MAP_LIMITS.query) || null
  const find = ask.find?.trim().slice(0, LOG_MAP_LIMITS.query) || null
  const words = query ?? find
  const hated = hatedNow(handle)
  const waiting = ask.from === 'waiting'
  const all = (waiting ? waitingItems(handle, LOG_MAP_LIMITS.maxItems) : [...noteItems(handle), ...factItems(handle, LOG_MAP_LIMITS.maxItems), ...mediaItems(handle, LOG_MAP_LIMITS.maxItems)]).filter((item) => !item.person || !hated.has(nameKey(item.person)))
  const chats = words && !waiting ? chatItems(handle, words, most).filter((item) => !item.person || !hated.has(nameKey(item.person))) : []
  const found = words ? all.filter((item) => matchesQuery(item, words)) : all
  const named = namedTopics(handle)
  const carried = find ? [...all, ...chats] : [...found, ...chats]
  const items = (waiting ? carried : carried.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))).slice(0, most).map((item) => (named?.topicOf[item.id] ? { ...item, topic: named.topicOf[item.id] } : item))
  const notes = waiting ? 0 : tableExists(handle, 'kbArticles') ? countOf(handle, 'SELECT COUNT(*) AS n FROM kbArticles') : 0
  const facts = waiting ? 0 : tableExists(handle, 'personFacts') ? countOf(handle, 'SELECT COUNT(*) AS n FROM personFacts WHERE closedAt IS NULL') : 0
  const media = waiting ? 0 : tableExists(handle, 'media') ? countOf(handle, "SELECT COUNT(*) AS n FROM media WHERE status = 'described' AND description IS NOT NULL AND description != ''") : 0
  const chatTotal = words && !waiting && tableExists(handle, 'searchChunks') ? countOf(handle, "SELECT COUNT(DISTINCT platform || char(0) || account || char(0) || conversationId) AS n FROM searchChunks") : 0
  const waitingCount = waiting ? all.length : 0
  const people = new Set(items.map((item) => item.person).filter(Boolean)).size
  const latest = carried.reduce((max, item) => ((item.at ?? '') > max ? (item.at ?? '') : max), '')
  return { items, ...(named ? { groups: named.groups } : {}), counts: { notes, facts, media, people, shown: items.length, total: waiting ? waitingCount : notes + facts + media + chatTotal }, query: words, rev: `${notes}:${facts}:${media}:${waitingCount}:${chats.length}:${latest}${named ? `:${named.builtAt}` : ''}`, builtAt: now.toISOString() }
}

export function logMapText(map: LogMap, grouping: LogMapGrouping = 'topics'): string {
  const regions = regionsOf(map.items, grouping, 12)
  const head = map.counts.posts !== undefined
    ? `log Map by ${LOG_MAP_GROUPING_WORDS[grouping].toLowerCase()}: ${map.counts.shown} of ${map.counts.total} posts and things people did with them${map.query ? ` matching "${map.query}"` : ''}.`
    : `log Map by ${LOG_MAP_GROUPING_WORDS[grouping].toLowerCase()}: ${map.counts.shown} of ${map.counts.total} items (${map.counts.notes} notes, ${map.counts.facts} facts about people, ${map.counts.media} pictures and files)${map.query ? ` matching "${map.query}"` : ''}.`
  const lines = regions.map((region) => `- ${region.title} (${region.count}): ${region.items.slice(0, 3).map((index) => map.items[index]?.title ?? '').filter(Boolean).join(' · ')}`)
  return [head, ...lines].join('\n')
}
