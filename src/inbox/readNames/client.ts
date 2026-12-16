import type { Database } from 'bun:sqlite'
import { db, handleOfIdentity, isBareId } from '../store/index'
import { chatIdOf, placeNameOf } from '../../storage/platform/index'
import { MENTION, OWNER_MENTION, REPLY_QUOTE_CHARS, UNKNOWN_MENTION, UNKNOWN_REPLY } from './types'
import type { NearMessage } from './types'

const named = (label: string | null | undefined): string | null => (label && !isBareId(label) ? label.replace(/^@/, '') : null)

const quoted = (text: string): string => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > REPLY_QUOTE_CHARS ? `${flat.slice(0, REPLY_QUOTE_CHARS - 1)}…` : flat
}

function ownerIdOf(on: Database, platform: string, account: string): string | null {
  const row = on.prepare('SELECT userId FROM accounts WHERE platform = ? AND account = ?').get(platform, account) as { userId: string } | null
  return row?.userId ?? null
}

export function chatTitleOf(platform: string, account: string, conversationId: string, on: Database = db()): string | null {
  try {
    const place = placeNameOf(on, platform, account, conversationId)
    if (place) return place
    const chatId = chatIdOf(platform, account, conversationId)
    const row = on.prepare('SELECT kind, name FROM chats WHERE chatId = ?').get(chatId) as { kind: string; name: string | null } | null
    if (row?.kind !== 'dm' && named(row?.name)) return named(row?.name)
    const people = on.prepare("SELECT DISTINCT COALESCE(i.handle, m.senderLabel) AS who FROM messages m LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId WHERE m.chatId = ? AND m.fromOwner = 0 ORDER BY m.sentAtMs DESC LIMIT 12").all(chatId) as { who: string | null }[]
    const names = [...new Set(people.map((p) => named(p.who)).filter((n): n is string => Boolean(n)))].slice(0, 4)
    if (row?.kind === 'dm' || (!row && names.length === 1)) return names[0] ? `your DM with ${names[0]}` : named(row?.name)
    return named(row?.name) ?? (names.length ? names.join(', ') : null)
  } catch {
    return null
  }
}

export function readHeadOf(platform: string, account: string, conversationId: string, on: Database = db()): string {
  const title = chatTitleOf(platform, account, conversationId, on)
  return title ? `${title} (${conversationId})` : conversationId
}

export function namedMentions(platform: string, account: string, text: string, on: Database = db(), known: Readonly<Record<string, string>> = {}): string {
  if (!text.includes('<@')) return text
  let owner: string | null = null
  try {
    owner = ownerIdOf(on, platform, account)
  } catch {
    owner = null
  }
  return text.replace(MENTION, (_whole, id: string) => {
    if (owner && id === owner) return OWNER_MENTION
    if (known[id]) return `@${known[id]}`
    try {
      const handle = handleOfIdentity(platform, id, on)
      return handle ? `@${handle}` : UNKNOWN_MENTION
    } catch {
      return UNKNOWN_MENTION
    }
  })
}

export function replyNameOf(platform: string, account: string, conversationId: string, replyTo: string, near: readonly NearMessage[] = [], on: Database = db()): string {
  const found = near.find((m) => m.id === replyTo)
  if (found) return `${found.fromMe ? 'you' : found.from}: "${quoted(namedMentions(platform, account, found.text, on))}"`
  try {
    const row = on.prepare('SELECT m.fromOwner, COALESCE(i.handle, m.senderLabel) AS who, m.text FROM messages m LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId WHERE m.chatId = ? AND m.platformMessageId = ? LIMIT 1').get(chatIdOf(platform, account, conversationId), replyTo) as { fromOwner: number; who: string | null; text: string } | null
    if (row) return `${row.fromOwner ? 'you' : named(row.who) ?? 'someone'}: "${quoted(namedMentions(platform, account, row.text, on))}"`
  } catch {
    return UNKNOWN_REPLY
  }
  return UNKNOWN_REPLY
}
