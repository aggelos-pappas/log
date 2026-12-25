import type { Database } from 'bun:sqlite'
import { extenderOf } from './extenders'

export const GROUP_OTHERS = 2

const OTHERS_SQL = "SELECT COUNT(*) AS n FROM memberships m WHERE m.platform = ?1 AND m.roomId = ?2 AND m.userId NOT LIKE 'self:%' AND m.userId NOT LIKE 'unknown:%' AND m.userId NOT IN (SELECT userId FROM accounts WHERE platform = ?1) AND lower(m.userId) NOT IN (SELECT '@' || lower(ltrim(account, '@')) FROM accounts WHERE platform = ?1 UNION SELECT '@' || lower(ltrim(account, '@')) FROM chats WHERE chatId = ?2) AND NOT (m.userId LIKE '@%' AND EXISTS (SELECT 1 FROM memberships known JOIN identities i ON i.platform = known.platform AND i.userId = known.userId WHERE known.platform = ?1 AND known.roomId = ?2 AND known.userId NOT LIKE '@%' AND lower(ltrim(i.handle, '@')) = lower(ltrim(m.userId, '@'))))"

export function othersIn(handle: Database, platform: string, chatId: string): number {
  return (handle.prepare(OTHERS_SQL).get(platform, chatId) as { n: number }).n
}

interface KeptChat {
  kind: string
  account: string
  conversationId: string
}

function toldGroup(handle: Database, platform: string, chat: KeptChat): boolean {
  return handle.prepare("SELECT 1 FROM events WHERE platform = ? AND account = ? AND conversationId = ? AND box LIKE 'group%' LIMIT 1").get(platform, chat.account, chat.conversationId) !== null
}

export function groupByMembers(handle: Database, platform: string, chatId: string): boolean {
  if (!extenderOf(platform).kindFromMembers) return false
  const chat = handle.prepare('SELECT kind, account, conversationId FROM chats WHERE chatId = ?').get(chatId) as KeptChat | null
  if (chat?.kind !== 'dm' && chat?.kind !== 'group') return false
  const others = othersIn(handle, platform, chatId)
  const kind = chat.kind === 'dm' ? (others >= GROUP_OTHERS ? 'group' : 'dm') : others === 1 && !toldGroup(handle, platform, chat) ? 'dm' : 'group'
  if (kind === chat.kind) return false
  return handle.prepare('UPDATE chats SET kind = ? WHERE chatId = ? AND kind = ?').run(kind, chatId, chat.kind).changes > 0
}

export function repairChatGroups(handle: Database): number {
  const rows = handle.prepare("SELECT chatId, platform FROM chats WHERE kind IN ('dm', 'group')").all() as { chatId: string; platform: string }[]
  let regrouped = 0
  for (const r of rows) if (groupByMembers(handle, r.platform, r.chatId)) regrouped += 1
  return regrouped
}
