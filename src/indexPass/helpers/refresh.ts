import type { Database } from 'bun:sqlite'
import { deleteState, getState, listState, putState } from '../../storage/state/index'
import { PASS_REFRESH, PASS_REFRESH_CHATS, PASS_SCOPE } from '../types'
import type { RefreshChat } from '../types'

export function refreshInIndex(handle: Database, chatId: string, now: number): void {
  putState(PASS_SCOPE, `${PASS_REFRESH}${chatId}`, { chatId }, now, handle)
}

export function chatsToRefresh(handle: Database, session: ReadonlySet<string>, limit: number = PASS_REFRESH_CHATS): RefreshChat[] {
  const waiting = listState<{ chatId: string }>(PASS_SCOPE, handle).filter((entry) => entry.key.startsWith(PASS_REFRESH))
  if (!waiting.length) return []
  const read = handle.prepare('SELECT chatId, platform, account, conversationId FROM chats WHERE chatId = ?')
  const out: RefreshChat[] = []
  for (const entry of waiting) {
    if (out.length >= limit) break
    const chat = read.get(entry.body.chatId) as Omit<RefreshChat, 'askedAt'> | null
    if (chat && session.has(`${chat.platform}:${chat.account}`.toLowerCase())) out.push({ ...chat, askedAt: entry.updatedAt })
  }
  return out
}

export function refreshDone(handle: Database, chats: readonly RefreshChat[]): void {
  for (const chat of chats) {
    const key = `${PASS_REFRESH}${chat.chatId}`
    if (getState(PASS_SCOPE, key, {}, handle)?.updatedAt === chat.askedAt) deleteState(PASS_SCOPE, key, handle)
  }
}
