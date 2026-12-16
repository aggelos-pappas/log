import type { Database } from 'bun:sqlite'
import { db, handleOfIdentity, isBareId, namedLabel, UNNAMED } from '../store/index'
import { chatIdOf, placeNameOf, serverKindsSql } from '../../storage/platform/index'
import { MIN_MIRROR_CHARS, NOT_SAID, REACTION, RECENT_PER_CHAT } from './types'
import type { LastWord, LastWordMessage, LastWordQuery, PersonChat } from './types'

import { personKeyOf, xPartiesOf } from '../../twitter/dm/person/client'
import { hatedKeyOf, hatedKeys } from '../../people/hated/client'
import { owedOf, ownerNamesFrom } from '../owed/client'
import type { OwnerNames } from '../owed/types'

export { personKeyOf }

const said = (text: string): string => text.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()

const isReaction = (m: LastWordMessage): boolean => REACTION.test(m.text.trim())

const isSaid = (m: LastWordMessage): boolean => !isReaction(m) && !NOT_SAID.test(m.text.trim())

const inOrder = (a: LastWordMessage, b: LastWordMessage): number => a.ms - b.ms || a.seq - b.seq

export function withoutMirrors(messages: readonly LastWordMessage[]): LastWordMessage[] {
  const sorted = [...messages].sort(inOrder)
  const firstSide = new Map<string, boolean>()
  for (const m of sorted) {
    const key = said(m.text)
    if (isSaid(m) && key.length >= MIN_MIRROR_CHARS && !firstSide.has(key)) firstSide.set(key, m.fromOwner)
  }
  return sorted.filter((m) => {
    const key = said(m.text)
    return !(key.length >= MIN_MIRROR_CHARS && firstSide.has(key) && firstSide.get(key) !== m.fromOwner)
  })
}

export function lastWordOfMessages(chat: { platform: string; account: string; kind: LastWord['kind']; with: string; conversationIds: string[]; place?: string }, messages: readonly LastWordMessage[]): LastWord | null {
  const kept = withoutMirrors(messages)
  const last = kept.filter(isSaid).at(-1)
  if (!last) return null
  const after = kept.filter((m) => isReaction(m) && inOrder(m, last) > 0)
  const theirReaction = last.fromOwner ? after.filter((m) => !m.fromOwner).at(-1) : undefined
  const text = last.text.trim() || (last.files ? `(${last.files} file${last.files === 1 ? '' : 's'})` : '(a voice note, image or sticker)')
  return {
    ...chat,
    personKey: personKeyOf(chat.conversationIds[0] ?? ''),
    lastAt: theirReaction?.at ?? last.at,
    lastFromMe: theirReaction ? false : last.fromOwner,
    lastText: theirReaction ? theirReaction.text.trim() : text,
    theyReacted: theirReaction ? (theirReaction.text.trim().match(REACTION)?.[1] ?? '') : null,
    youReactedOnly: !last.fromOwner && after.some((m) => m.fromOwner),
    waiting: !last.fromOwner,
    followUp: Boolean(theirReaction),
  }
}

interface Row {
  platform: string
  account: string
  kind: string
  name: string | null
  conversationId: string
  seq: number
  ms: number
  at: string
  fromOwner: number
  senderUserId: string
  senderPlatform: string
  senderLabel: string | null
  text: string
  files: number
}

const ONE_CHAT_SQL = `
SELECT c.platform, c.account, c.kind, c.name, c.conversationId, m.seq, m.sentAtMs AS ms, m.sentAt AS at, m.fromOwner, m.senderUserId, m.senderPlatform,
  COALESCE(i.handle, m.senderLabel) AS senderLabel, m.text,
  (SELECT COUNT(*) FROM attachments a WHERE a.messageKey = m.messageKey) AS files
FROM chats c
JOIN messages m ON m.seq IN (SELECT seq FROM messages WHERE chatId = c.chatId ORDER BY sentAtMs DESC, seq DESC LIMIT ?3)
LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId
WHERE c.kind IN ('dm', 'group') AND c.platform = ?1 AND c.account = ?2 AND c.conversationId IN (SELECT value FROM json_each(?4))`

const RECENT_SQL = `
SELECT c.platform, c.account, c.kind, c.name, c.conversationId, m.seq, m.sentAtMs AS ms, m.sentAt AS at, m.fromOwner, m.senderUserId, m.senderPlatform,
  COALESCE(i.handle, m.senderLabel) AS senderLabel, m.text,
  (SELECT COUNT(*) FROM attachments a WHERE a.messageKey = m.messageKey) AS files
FROM (
  SELECT m.*, ROW_NUMBER() OVER (PARTITION BY m.chatId ORDER BY m.sentAtMs DESC, m.seq DESC) AS rn
  FROM messages m JOIN chats c ON c.chatId = m.chatId
  WHERE c.kind IN ('dm', 'group') AND (?1 IS NULL OR c.platform = ?1) AND (?2 IS NULL OR c.account = ?2)
) m
JOIN chats c ON c.chatId = m.chatId
LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId
WHERE m.rn <= ?3`

type Namer = (label: string | null, userId: string) => string

function namerFor(platform: string, account: string, on: Database, thorough: boolean): Namer {
  const known = new Map<string, string>()
  return (label, userId) => {
    if (!isBareId(label)) return String(label).replace(/^@/, '')
    const id = (userId || label || '').replace(/^@/, '')
    const kept = known.get(id)
    if (kept) return kept
    const name = handleOfIdentity(platform, id, on) ?? (thorough ? namedLabel(platform, account, label, id) : UNNAMED)
    known.set(id, name)
    return name
  }
}

function labelOf(kind: 'dm' | 'group', rows: readonly Row[], name: Namer): string {
  const names = [...new Set(rows.map((r) => r.name).filter((n): n is string => Boolean(n)))]
  if (kind === 'group') {
    if (names[0]) return names[0]
    const people = [...new Set(rows.filter((r) => !r.fromOwner).map((r) => name(r.senderLabel, r.senderUserId)))]
    return people.slice(0, 4).join(', ') || UNNAMED
  }
  const theirs = [...rows].filter((r) => !r.fromOwner).sort((a, b) => b.ms - a.ms || b.seq - a.seq)[0]
  if (theirs) return name(theirs.senderLabel, theirs.senderUserId)
  const mine = new Set(rows.filter((r) => r.fromOwner).map((r) => r.senderUserId))
  const other = rows.flatMap((r) => xPartiesOf(r.conversationId)).find((id) => !mine.has(id))
  return name(names[0] ?? null, other ?? '')
}

export function chatsOf(query: LastWordQuery = {}, on: Database = db(), perChat: number = RECENT_PER_CHAT): PersonChat[] {
  const rows = (query.conversationIds && query.platform && query.account ? on.prepare(ONE_CHAT_SQL).all(query.platform, query.account, perChat, JSON.stringify(query.conversationIds)) : on.prepare(RECENT_SQL).all(query.platform ?? null, query.account ?? null, perChat)) as Row[]
  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    const key = `${r.platform}\u0000${r.account}\u0000${personKeyOf(r.conversationId)}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const namers = new Map<string, { quick: Namer; thorough: Namer }>()
  return [...groups.values()].map((group) => {
    const { platform, account } = group[0]
    const namer = namers.get(`${platform}\u0000${account}`) ?? { quick: namerFor(platform, account, on, false), thorough: namerFor(platform, account, on, true) }
    namers.set(`${platform}\u0000${account}`, namer)
    const others = new Set(group.filter((r) => !r.fromOwner).map((r) => r.senderUserId))
    const kind: 'dm' | 'group' = group.some((r) => r.kind === 'group') || others.size > 1 ? 'group' : 'dm'
    const conversationIds = [...new Set(group.map((r) => r.conversationId))]
    const messages = group.map((r) => ({ conversationId: r.conversationId, seq: r.seq, ms: r.ms, at: r.at, fromOwner: r.fromOwner === 1, senderUserId: r.senderUserId, senderPlatform: r.senderPlatform, senderLabel: r.senderLabel, text: r.text ?? '', files: r.files }))
    const quick = labelOf(kind, group, namer.quick)
    return { platform, account, kind, storedAsGroup: group.some((r) => r.kind === 'group'), with: quick, personKey: personKeyOf(group[0].conversationId), conversationIds, messages, named: () => (quick === UNNAMED ? labelOf(kind, group, namer.thorough) : quick) }
  })
}

export function withHated(chat: { platform: string; kind: LastWord['kind']; conversationIds: readonly string[] }, messages: readonly LastWordMessage[], hated: ReadonlySet<string>, members: readonly { platform: string; userId: string }[] = []): boolean {
  if (!hated.size) return false
  const platform = messages.find((m) => m.senderPlatform)?.senderPlatform ?? chat.platform
  const isHated = (m: LastWordMessage): boolean => hated.has(hatedKeyOf(m.senderPlatform ?? platform, m.senderUserId))
  const theirs = messages.filter((m) => !m.fromOwner)
  if (chat.kind !== 'dm') {
    const last = [...theirs].sort(inOrder).at(-1)
    return Boolean(last && isHated(last))
  }
  if (theirs.some(isHated) || members.some((m) => hated.has(hatedKeyOf(m.platform, m.userId)))) return true
  return chat.conversationIds.flatMap((id) => xPartiesOf(id)).some((id) => hated.has(hatedKeyOf(platform, id)))
}

function membersOf(on: Database, chat: { platform: string; account: string; conversationIds: readonly string[] }): { platform: string; userId: string }[] {
  const rooms = chat.conversationIds.map((id) => chatIdOf(chat.platform, chat.account, id))
  if (!rooms.length) return []
  try {
    return on.prepare(`SELECT platform, userId FROM memberships WHERE roomId IN (${rooms.map(() => '?').join(',')})`).all(...rooms) as { platform: string; userId: string }[]
  } catch {
    return []
  }
}

type BotCheck = (platform: string, userId: string, label: string | null) => boolean

function botCheckFor(on: Database): BotCheck {
  const known = new Map<string, boolean>()
  return (platform, userId, label) => {
    if (label && /\bbot\b/i.test(label)) return true
    const key = `${platform}\u0000${userId}`
    const kept = known.get(key)
    if (kept !== undefined) return kept
    let bot = false
    try {
      bot = Boolean(on.prepare("SELECT 1 FROM identityProfiles WHERE platform = ? AND userId = ? AND json_extract(extra, '$.bot') = 1").get(platform, userId))
    } catch {
      bot = false
    }
    known.set(key, bot)
    return bot
  }
}

function ownerNamesOf(on: Database, platform: string, account: string, ids: ReadonlySet<string>): OwnerNames {
  let rows: { handle: string | null; displayName: string | null; userId: string }[] = []
  try {
    rows = on.prepare('SELECT handle, displayName, userId FROM identities WHERE platform = ? AND (lower(handle) = lower(?) OR userId IN (SELECT value FROM json_each(?)))').all(platform, account.replace(/^@/, ''), JSON.stringify([...ids])) as typeof rows
  } catch {
    rows = []
  }
  return ownerNamesFrom([account, ...rows.map((r) => r.handle)], rows.map((r) => r.displayName), [...ids, ...rows.map((r) => r.userId)])
}

export function ownerNamesFor(platform: string, account: string, on: Database = db()): OwnerNames {
  const row = on.prepare('SELECT userId FROM accounts WHERE platform = ? AND account = ?').get(platform, account) as { userId: string } | null
  return ownerNamesOf(on, platform, account, new Set(row ? [row.userId] : []))
}

function ownerIdsOf(messages: readonly { platform?: string; account?: string; fromOwner: boolean; senderUserId: string }[], key: (m: { platform?: string; account?: string }) => string): Map<string, Set<string>> {
  const ids = new Map<string, Set<string>>()
  for (const m of messages) {
    if (!m.fromOwner || !m.senderUserId) continue
    const at = key(m)
    ids.set(at, (ids.get(at) ?? new Set()).add(m.senderUserId))
  }
  return ids
}

function withOwed(word: LastWord, messages: readonly LastWordMessage[], me: OwnerNames, isBot: BotCheck): LastWord {
  if (!word.waiting) return word
  const said = saidOnly(messages).sort(inOrder).map((m) => ({ fromOwner: m.fromOwner, text: m.text.trim(), at: m.at, senderLabel: isBareId(m.senderLabel) ? null : String(m.senderLabel).replace(/^@/, ''), bot: !m.fromOwner && isBot(m.senderPlatform ?? word.platform, m.senderUserId, m.senderLabel) }))
  return { ...word, owed: owedOf(word.kind, said, me) }
}

export function lastWordOf(query: LastWordQuery = {}, on: Database = db()): LastWord[] {
  const words: LastWord[] = []
  const hated = hatedKeys(on)
  const chats = chatsOf(query, on)
  const accountKey = (c: { platform: string; account: string }) => `${c.platform}\u0000${c.account}`
  const ids = ownerIdsOf(chats.flatMap((c) => c.messages.map((m) => ({ ...m, platform: c.platform, account: c.account }))), (m) => `${m.platform}\u0000${m.account}`)
  const names = new Map<string, OwnerNames>()
  const isBot = botCheckFor(on)
  for (const chat of chats) {
    if (withHated(chat, chat.messages, hated, hated.size && chat.kind === 'dm' ? membersOf(on, chat) : [])) continue
    const word = lastWordOfMessages(chat, chat.messages)
    if (!word) continue
    const key = accountKey(chat)
    const me = names.get(key) ?? ownerNamesOf(on, chat.platform, chat.account, ids.get(key) ?? new Set())
    names.set(key, me)
    const owed = withOwed(word, chat.messages, me, isBot)
    words.push(owed.with === UNNAMED && (owed.waiting || owed.followUp) ? { ...owed, with: chat.named() } : owed)
  }
  return words.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt))
}

export function saidOnly(messages: readonly LastWordMessage[]): LastWordMessage[] {
  return withoutMirrors(messages).filter(isSaid)
}

export function waitingOf(words: readonly LastWord[]): { waiting: LastWord[]; followUps: LastWord[] } {
  return { waiting: words.filter((w) => w.waiting), followUps: words.filter((w) => w.followUp) }
}

const channelSql = () => `
SELECT c.platform, c.account, c.kind, c.name, c.conversationId, m.seq, m.sentAtMs AS ms, m.sentAt AS at, m.fromOwner, m.senderUserId, m.senderPlatform,
  COALESCE(i.handle, m.senderLabel) AS senderLabel, m.text,
  (SELECT COUNT(*) FROM attachments a WHERE a.messageKey = m.messageKey) AS files
FROM (
  SELECT m.*, ROW_NUMBER() OVER (PARTITION BY m.chatId ORDER BY m.sentAtMs DESC, m.seq DESC) AS rn
  FROM messages m JOIN chats c ON c.chatId = m.chatId
  WHERE c.kind IN (${serverKindsSql()}) AND (?1 IS NULL OR c.platform = ?1) AND (?2 IS NULL OR c.account = ?2)
) m
JOIN chats c ON c.chatId = m.chatId
LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId
WHERE m.rn <= ?3`

export function channelWordsOf(query: LastWordQuery = {}, on: Database = db(), perChat: number = RECENT_PER_CHAT): LastWord[] {
  const rows = on.prepare(channelSql()).all(query.platform ?? null, query.account ?? null, perChat) as Row[]
  const chats = new Map<string, Row[]>()
  for (const r of rows) {
    const key = `${r.platform}\u0000${r.account}\u0000${r.conversationId}`
    chats.set(key, [...(chats.get(key) ?? []), r])
  }
  const words: LastWord[] = []
  const hated = hatedKeys(on)
  const ids = ownerIdsOf(rows.map((r) => ({ platform: r.platform, account: r.account, fromOwner: r.fromOwner === 1, senderUserId: r.senderUserId })), (m) => `${m.platform}\u0000${m.account}`)
  const names = new Map<string, OwnerNames>()
  const isBot = botCheckFor(on)
  for (const group of chats.values()) {
    if (!group.some((r) => r.fromOwner === 1)) continue
    const { platform, account, conversationId } = group[0]
    const name = namerFor(platform, account, on, false)
    const messages = group.map((r) => ({ conversationId: r.conversationId, seq: r.seq, ms: r.ms, at: r.at, fromOwner: r.fromOwner === 1, senderUserId: r.senderUserId, senderPlatform: r.senderPlatform, senderLabel: r.senderLabel, text: r.text ?? '', files: r.files }))
    if (withHated({ platform, kind: 'channel', conversationIds: [conversationId] }, messages, hated)) continue
    const theirs = saidOnly(messages).filter((m) => !m.fromOwner).at(-1)
    const place = placeNameOf(on, platform, account, conversationId) ?? group[0].name ?? conversationId
    const word = lastWordOfMessages({ platform, account, kind: 'channel', with: theirs ? name(theirs.senderLabel, theirs.senderUserId) : UNNAMED, conversationIds: [conversationId], place }, messages)
    if (!word) continue
    const key = `${platform}\u0000${account}`
    const me = names.get(key) ?? ownerNamesOf(on, platform, account, ids.get(key) ?? new Set())
    names.set(key, me)
    words.push(withOwed(word, messages, me, isBot))
  }
  return words.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt))
}
