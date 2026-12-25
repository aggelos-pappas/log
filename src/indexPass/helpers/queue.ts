import type { Database } from 'bun:sqlite'
import { getState, putState } from '../../storage/state/index'
import { PASS_BACKLOG_CHATS, PASS_CHAT_LINES, PASS_CURSOR, PASS_DEFERRED, PASS_SCOPE, PASS_SLICE_CHATS, PASS_SLICE_LINES } from '../types'
import type { PassChat, PassLine } from '../types'

interface Row {
  seq: number
  messageKey: string
  chatId: string
  fromOwner: number
  sentAt: string
  text: string
  platform: string
  account: string
  conversationId: string
  kind: string
}

export function headOf(handle: Database): number {
  return (handle.prepare('SELECT COALESCE(MAX(seq), 0) AS n FROM messages').get() as { n: number }).n
}

export function cursorOf(handle: Database): number {
  return getState<{ throughSeq: number }>(PASS_SCOPE, PASS_CURSOR, {}, handle)?.body.throughSeq ?? 0
}

export function saveCursor(handle: Database, throughSeq: number, now: number): void {
  putState(PASS_SCOPE, PASS_CURSOR, { throughSeq }, now, handle)
}

export type DeferredChats = Record<string, { from: number; through: number }>

export function deferredOf(handle: Database): DeferredChats {
  return { ...(getState<DeferredChats>(PASS_SCOPE, PASS_DEFERRED, {}, handle)?.body ?? {}) }
}

export function saveDeferred(handle: Database, deferred: DeferredChats, now: number): void {
  putState(PASS_SCOPE, PASS_DEFERRED, deferred, now, handle)
}

export function backlogOf(handle: Database, cursor: number): number {
  return (handle.prepare('SELECT COUNT(DISTINCT chatId) AS n FROM (SELECT chatId FROM messages WHERE seq > ? LIMIT ?)').get(cursor, PASS_BACKLOG_CHATS * 40) as { n: number }).n
}

export interface SliceOptions {
  chatIds?: readonly string[]
  limit?: number
  platform?: string
  account?: string
  since?: string
  until?: number
  chats?: number
  lines?: number
}

export function sliceOf(handle: Database, cursor: number, options: SliceOptions = {}): { chats: PassChat[]; throughSeq: number } {
  const lineBudget = Math.max(1, options.lines ?? PASS_SLICE_LINES)
  const chatBudget = Math.max(1, options.chats ?? PASS_SLICE_CHATS)
  const where = ['m.seq > ?']
  const values: (string | number)[] = [cursor]
  if (options.platform) {
    where.push('c.platform = ?')
    values.push(options.platform)
  }
  if (options.account) {
    where.push('c.account = ?')
    values.push(options.account)
  }
  if (options.chatIds?.length) {
    where.push(`c.chatId IN (${options.chatIds.map(() => '?').join(', ')})`)
    values.push(...options.chatIds)
  }
  if (options.since) {
    where.push('m.sentAt >= ?')
    values.push(options.since)
  }
  if (options.until !== undefined) {
    where.push('m.seq <= ?')
    values.push(options.until)
  }
  const rows = handle.prepare(`SELECT m.seq, m.messageKey, m.chatId, m.fromOwner, m.sentAt, m.text, c.platform, c.account, c.conversationId, c.kind FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE ${where.join(' AND ')} ORDER BY m.seq LIMIT ?`).all(...values, lineBudget) as Row[]
  if (!rows.length) return { chats: [], throughSeq: cursor }
  const order: string[] = []
  const byChat = new Map<string, Row[]>()
  for (const row of rows) {
    const held = byChat.get(row.chatId)
    if (held) held.push(row)
    else {
      byChat.set(row.chatId, [row])
      order.push(row.chatId)
    }
  }
  const full = rows.length === lineBudget
  const onlyOne = order.length === 1
  if (full && !onlyOne) order.pop()
  const picked = full && onlyOne ? [order[0]] : order.slice(0, chatBudget)
  const chats: PassChat[] = picked.map((chatId) => {
    const list = byChat.get(chatId)!
    const first = list[0]
    const lines: PassLine[] = list.slice(0, PASS_CHAT_LINES).map((r) => ({ seq: r.seq, messageKey: r.messageKey, chatId: r.chatId, platform: r.platform, account: r.account, conversationId: r.conversationId, kind: r.kind, fromOwner: r.fromOwner === 1, sentAt: r.sentAt, text: r.text ?? '' }))
    return { chatId, platform: first.platform, account: first.account, conversationId: first.conversationId, kind: first.kind, lines, throughSeq: lines[lines.length - 1].seq }
  })
  return { chats, throughSeq: chats.length ? chats[chats.length - 1].throughSeq : cursor }
}

export function deferChat(deferred: DeferredChats, chat: PassChat): void {
  const held = deferred[chat.chatId]
  const from = chat.lines[0].seq - 1
  deferred[chat.chatId] = { from: held ? Math.min(held.from, from) : from, through: held ? Math.max(held.through, chat.throughSeq) : chat.throughSeq }
}

export function settleDeferred(deferred: DeferredChats, chat: PassChat): void {
  const held = deferred[chat.chatId]
  if (!held) return
  if (chat.throughSeq >= held.through) delete deferred[chat.chatId]
  else deferred[chat.chatId] = { from: chat.throughSeq, through: held.through }
}

export function deferredChats(handle: Database, deferred: DeferredChats, session: ReadonlySet<string>, limit: number = PASS_SLICE_CHATS): PassChat[] {
  const chats: PassChat[] = []
  const owner = handle.prepare('SELECT platform, account FROM chats WHERE chatId = ?')
  for (const [chatId, span] of Object.entries(deferred)) {
    if (chats.length >= limit) break
    const at = owner.get(chatId) as { platform: string; account: string } | null
    if (!at || !session.has(`${at.platform}:${at.account}`.toLowerCase())) continue
    const chat = sliceOf(handle, span.from, { chatIds: [chatId], until: span.through }).chats[0]
    if (chat) chats.push(chat)
  }
  return chats
}
