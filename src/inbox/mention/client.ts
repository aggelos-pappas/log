import type { Database } from 'bun:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { getState, putState } from '../../storage/state/index'
import { db } from '../store/index'
import { chatMessages } from '../dbRead/index'
import { heldText, judgeText } from '../judge/index'
import { localTime, settingsPath } from '../watch/index'
import { sentByLog, sentByLogIds } from '../byHand/index'
import type { DbMessage } from '../dbRead/types'
import { MENTION_DEFAULT, MENTION_FRESH_MS, MENTION_LINES, MENTION_LINE_CHARS, MENTION_MAX_ROWS, MENTION_SETTLE_MS, MENTION_SHOWN, MENTION_TEXT_CHARS } from './types'
import type { MentionDeps, MentionHit, MentionRead, MentionRow } from './types'

export const mentionDeps: MentionDeps = {
  handle: db,
  now: () => Date.now(),
  words: () => mentionWords(),
  chat: (platform, account, conversationId, limit) => chatMessages(platform, account, conversationId, limit),
}

export function mentionWords(env: NodeJS.ProcessEnv = process.env, file: string = settingsPath()): string[] {
  let raw: unknown = env.LOG_MENTION
  if (!raw && existsSync(file)) {
    try {
      raw = (JSON.parse(readFileSync(file, 'utf8')) as { mention?: unknown }).mention
    } catch {}
  }
  const parts = String(raw ?? '').split(',').map((p) => p.trim()).filter(Boolean)
  return parts.length ? parts : [MENTION_DEFAULT]
}

export function mentionIn(text: string, words: readonly string[]): MentionHit | null {
  const lower = text.toLowerCase()
  let best: { at: number; word: string } | null = null
  for (const word of words) {
    const needle = word.toLowerCase()
    if (!needle) continue
    for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, at + 1)) {
      const before = at === 0 ? '' : lower[at - 1]
      const after = lower[at + needle.length] ?? ''
      if (/[a-z0-9_@]/i.test(before) || /[a-z0-9_]/i.test(after)) continue
      if (!best || at < best.at) best = { at, word }
      break
    }
  }
  if (!best) return null
  return { word: best.word, instruction: text.slice(best.at + best.word.length).trim() }
}

function latestSeq(handle: Database): number {
  const row = handle.prepare('SELECT MAX(seq) AS seq FROM messages').get() as { seq: number | null }
  return row.seq ?? 0
}

interface ScanRow {
  seq: number
  messageKey: string
  platform: string
  account: string
  conversationId: string
  who: string
  messageId: string | null
  at: string
  text: string
  receivedAt: string
}

function ownerMentionsAfter(handle: Database, after: number, settledBefore: string, words: readonly string[]): { matched: (ScanRow & MentionHit)[]; through: number } {
  const rows = handle
    .prepare(`SELECT m.seq, m.messageKey, c.platform, c.account, c.conversationId, COALESCE(c.name, c.conversationId) AS who, m.platformMessageId AS messageId, m.sentAt AS at, m.text, m.receivedAt FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.seq > ? AND m.fromOwner = 1 AND m.source = 'live' ORDER BY m.seq LIMIT ?`)
    .all(after, MENTION_MAX_ROWS) as ScanRow[]
  const settled = rows.filter((r) => r.receivedAt <= settledBefore)
  const firstUnsettled = rows.find((r) => r.receivedAt > settledBefore)
  const through = firstUnsettled ? Math.max(after, firstUnsettled.seq - 1) : (settled.at(-1)?.seq ?? after)
  return { matched: mentionedOf(handle, settled.filter((r) => r.seq <= through), words), through }
}

function ownerMentionsBack(handle: Database, sinceIso: string, settledBefore: string, words: readonly string[]): (ScanRow & MentionHit)[] {
  const rows = handle
    .prepare(`SELECT m.seq, m.messageKey, c.platform, c.account, c.conversationId, COALESCE(c.name, c.conversationId) AS who, m.platformMessageId AS messageId, m.sentAt AS at, m.text, m.receivedAt FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.fromOwner = 1 AND m.source = 'live' AND m.receivedAt >= ? ORDER BY m.seq DESC LIMIT ?`)
    .all(sinceIso, MENTION_MAX_ROWS) as ScanRow[]
  return mentionedOf(handle, rows.filter((r) => r.receivedAt <= settledBefore), words)
}

function mentionedOf(handle: Database, rows: readonly ScanRow[], words: readonly string[]): (ScanRow & MentionHit)[] {
  const ids = sentByLogIds(handle, [...new Set(rows.map((r) => r.platform))])
  const matched: (ScanRow & MentionHit)[] = []
  for (const row of rows) {
    if (sentByLog(ids, row.platform, row.messageId)) continue
    const hit = mentionIn(row.text ?? '', words)
    if (hit) matched.push({ ...row, ...hit })
  }
  return matched
}

function safeContextLine(line: DbMessage): string {
  const judged = line.fromMe ? null : judgeText(line.text ?? '')
  if (judged?.verdict === 'held') return heldText(judged, (line.text ?? '').length)
  const text = line.text || (line.attachments?.length ? `[${line.attachments.map((a) => a.name).join(', ')}]` : '(no text)')
  return text.replace(/\s+/g, ' ').slice(0, MENTION_LINE_CHARS)
}

function contextLines(row: MentionRow, chat: MentionDeps['chat']): string[] {
  try {
    const lines = chat(row.platform, row.account, row.conversationId, MENTION_LINES)
    if (!lines.length) return ['    the chat around it: log.db holds no lines for this chat yet']
    return ['    the chat around it, newest last:', ...lines.map((l) => `      ${localTime(l.at)} ${l.fromMe ? 'the owner' : l.from}: ${safeContextLine(l)}`)]
  } catch {
    return ['    the chat around it: could not be read']
  }
}

export function mentionLines(rows: readonly MentionRow[], chat: MentionDeps['chat']): string {
  return [
    `>>> THE OWNER MENTIONED LOG (${rows.length}), so do it in this session with your normal tools (read, search, browser, terminal, and each platform's read and send tools):`,
    ...rows.flatMap((r) => [
      `  ${r.platform} ${r.account}${r.who !== r.conversationId ? ` with ${r.who}` : ''} (chat ${r.conversationId}), the owner at ${localTime(r.at)}: "${r.instruction.replace(/\s+/g, ' ').slice(0, MENTION_TEXT_CHARS) || '(nothing after the mention: continue the earlier thread in this chat)'}"`,
      ...contextLines(r, chat),
      '    answer in this chat only if the instruction asks for it (through that platform\'s send tool, with the governor, voice gate and claims as usual); otherwise report the result here.',
    ]),
  ].join('\n')
}

export function scanMentions(reader: string, deps: MentionDeps = mentionDeps): number {
  const handle = deps.handle()
  return handle.transaction(() => scanMentionsNow(reader, deps, handle)).immediate()
}

function scanMentionsNow(reader: string, deps: MentionDeps, handle: Database): number {
  const now = deps.now()
  const settledBefore = new Date(now - MENTION_SETTLE_MS).toISOString()
  const held = getState<number>('mentionSeen', reader, {}, handle)
  const insert = handle.prepare(`INSERT OR IGNORE INTO mentions (messageKey, platform, account, conversationId, who, at, instruction, state, seenAt) VALUES (?, ?, ?, ?, ?, ?, ?, 'waiting', ?)`)
  const seenAt = new Date(now).toISOString()
  let inserted = 0
  if (!held) {
    const since = new Date(now - MENTION_FRESH_MS).toISOString()
    for (const row of ownerMentionsBack(handle, since, settledBefore, deps.words())) {
      inserted += insert.run(row.messageKey, row.platform, row.account, row.conversationId, row.who, row.at, row.instruction, seenAt).changes
    }
    putState('mentionSeen', reader, latestSeq(handle), now, handle)
  } else {
    const { matched, through } = ownerMentionsAfter(handle, held.body, settledBefore, deps.words())
    for (const row of matched) {
      inserted += insert.run(row.messageKey, row.platform, row.account, row.conversationId, row.who, row.at, row.instruction, seenAt).changes
    }
    if (through !== held.body) putState('mentionSeen', reader, through, now, handle)
  }
  return inserted
}

export function waitingMentions(handle: Database = db(), filter?: { platform: string; account: string; conversationId: string }, limit: number = MENTION_SHOWN): MentionRow[] {
  if (filter) {
    return handle
      .prepare(`SELECT messageKey, platform, account, conversationId, who, at, instruction FROM mentions WHERE state = 'waiting' AND platform = ? AND account = ? AND conversationId = ? ORDER BY at, messageKey LIMIT ?`)
      .all(filter.platform, filter.account, filter.conversationId, limit) as MentionRow[]
  }
  return handle
    .prepare(`SELECT messageKey, platform, account, conversationId, who, at, instruction FROM mentions WHERE state = 'waiting' ORDER BY at, messageKey LIMIT ?`)
    .all(limit) as MentionRow[]
}

export function claimWaitingMentions(
  handle: Database,
  rows: readonly MentionRow[],
  turnId: string,
  state: 'taken' | 'done' = 'taken',
  actionId?: string,
  now: number = Date.now(),
): MentionRow[] {
  if (!rows.length) return []
  const handledAt = new Date(now).toISOString()
  return handle.transaction(() => {
    const mark = handle.prepare(`UPDATE mentions SET state = ?, turnId = ?, handledAt = ?, actionId = ? WHERE messageKey = ? AND state = 'waiting'`)
    const claimed: MentionRow[] = []
    for (const row of rows) {
      const changed = mark.run(state, turnId, handledAt, actionId ?? null, row.messageKey).changes
      if (changed > 0) claimed.push(row)
    }
    return claimed
  }).immediate()
}

export function releaseMentions(handle: Database, messageKeys: readonly string[]): void {
  if (!messageKeys.length) return
  handle.transaction(() => {
    const mark = handle.prepare(`UPDATE mentions SET state = 'waiting', turnId = NULL, handledAt = NULL, actionId = NULL WHERE messageKey = ?`)
    for (const key of messageKeys) mark.run(key)
  }).immediate()
}

export function completeMentions(handle: Database, messageKeys: readonly string[], actionId: string): void {
  if (!messageKeys.length) return
  handle.transaction(() => {
    const mark = handle.prepare(`UPDATE mentions SET state = 'done', actionId = ? WHERE messageKey = ?`)
    for (const key of messageKeys) mark.run(actionId, key)
  }).immediate()
}

export function readMentions(reader: string, deps: MentionDeps = mentionDeps): MentionRead {
  const handle = deps.handle()
  return handle.transaction(() => readMentionsNow(reader, deps, handle)).immediate()
}

function readMentionsNow(reader: string, deps: MentionDeps, handle: Database): MentionRead {
  const now = deps.now()
  scanMentionsNow(reader, deps, handle)
  const take = deps.mayTake
  const rows = take ? waitingMentions(handle, undefined, MENTION_MAX_ROWS).filter((row) => take(reader, row)).slice(0, MENTION_SHOWN) : waitingMentions(handle)
  if (rows.length) {
    const turnId = `${reader}:${new Date(now).toISOString()}`
    const mark = handle.prepare(`UPDATE mentions SET state = 'taken', turnId = ?, handledAt = ? WHERE messageKey = ? AND state = 'waiting'`)
    for (const row of rows) mark.run(turnId, new Date(now).toISOString(), row.messageKey)
  }
  return { rows, text: rows.length ? mentionLines(rows, deps.chat) : null }
}
