import type { Database } from 'bun:sqlite'
import { chatIdOf } from '../../storage/platform/index'
import { db } from '../store/index'
import type { SaidChat, SaidChatFound } from './types'

interface HeldChat {
  conversationId: string
  kind: string
  name: string | null
  people: string[]
}

const plain = (text: string): string => text.trim().replace(/^@/, '').toLowerCase()

function heldChats(on: Database, platform: string, account: string): HeldChat[] {
  const chats = on.prepare("SELECT conversationId, kind, name FROM chats WHERE platform = ? AND account = ? AND kind IN ('dm', 'group')").all(platform, account) as { conversationId: string; kind: string; name: string | null }[]
  const senders = on.prepare("SELECT DISTINCT c.conversationId, COALESCE(i.handle, m.senderLabel) AS who FROM messages m JOIN chats c ON c.chatId = m.chatId LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId WHERE c.platform = ? AND c.account = ? AND c.kind IN ('dm', 'group') AND m.fromOwner = 0").all(platform, account) as { conversationId: string; who: string | null }[]
  const people = new Map<string, string[]>()
  for (const { conversationId, who } of senders) if (who?.trim()) people.set(conversationId, [...(people.get(conversationId) ?? []), who.trim()])
  return chats.map((c) => ({ ...c, people: people.get(c.conversationId) ?? [] }))
}

function saidChatOf(chat: HeldChat): SaidChat {
  const handle = chat.kind === 'dm' && chat.people.length === 1 ? chat.people[0]! : null
  return { conversationId: chat.conversationId, kind: chat.kind, title: chat.name?.trim() || handle || chat.people.join(', ') || chat.conversationId, handle }
}

function foundOf(chats: readonly HeldChat[]): SaidChatFound {
  if (!chats.length) return { found: 'none' }
  return chats.length === 1 ? { found: 'one', chat: saidChatOf(chats[0]!) } : { found: 'several', chats: chats.map(saidChatOf) }
}

export function chatOfSaid(platform: string, account: string, said: string, on: Database = db()): SaidChatFound {
  const key = plain(said)
  if (!key) return { found: 'none' }
  const chats = heldChats(on, platform, account)
  const byId = chats.filter((c) => c.conversationId === said.trim())
  if (byId.length) return foundOf(byId)
  const withThem = chats.filter((c) => c.kind === 'dm' && c.people.some((p) => plain(p) === key))
  if (withThem.length) return foundOf(withThem)
  return foundOf(chats.filter((c) => c.name && plain(c.name) === key))
}

export function chatKindOf(platform: string, account: string, conversationId: string, on: Database = db()): string | null {
  const row = on.prepare('SELECT kind FROM chats WHERE chatId = ?').get(chatIdOf(platform, account, conversationId)) as { kind: string } | null
  return row?.kind ?? null
}

export function severalChatsLine(said: string, chats: readonly SaidChat[]): string {
  return [`${chats.length} chats match "${said}": say which by its id`, ...chats.map((c) => `  ${c.conversationId}  ${c.title}${c.handle ? ` (@${c.handle})` : ''}, ${c.kind}`)].join('\n')
}
