import { inboxTextWithVoiceNotes } from '../../media/voiceNotes/index'
import { readByHand, sentByLog, sentByLogIds } from '../byHand/index'
import { mentionDeps, readMentions } from '../mention/index'
import { mayTakeMention } from '../mentionRoute/index'
import type { MentionRead } from '../mention/types'
import { db } from '../store/index'
import { chatMessages, replyChainOf } from '../dbRead/index'
import { threadLines, turnText } from '../thread/client'
import { THREAD_TURNS } from '../thread/types'
import type { ReplyChain, ThreadRead } from '../thread/types'
import { chatIdOf } from '../../storage/platform/index'
import { takeAsks } from '../../memory/cardAsks/index'
import type { CardAsksRead } from '../../memory/cardAsks/index'
import { withoutIgnored } from '../ignore/index'
import { heldText, judgeText, judgedMessages } from '../judge/index'
import type { DbMessage } from '../dbRead/types'
import { inboxContext, localTime, placeLabel, storedInboxContext, takeAlerts, takePending, twitterAccounts } from '../watch/index'
import type { InboxMessage } from '../watch/types'
import { pipelineLine } from '../pipeline/client'
import { readWaitingOutside } from '../waiting/index'
import type { WaitingReport } from '../waiting/index'
import type { ChatRead, LogSent, PendingRead, WhoLine } from './types'

export const ONE_PROCESS_LINE = '>>> ONE PROCESS PER ACCOUNT, NEVER TWO (rule 105): a second watcher tried to start and was refused. Every session shares the one watcher per account through the inbox; another is never started. The owner is told now.'

const SECOND_WATCHER = '!!! DUPLICATEWATCHER '

export const READER_PATTERN = /^[A-Za-z0-9_-]{1,80}$/

export const CONVERSATION_LINES = 12

export const WAITING_LINES = 12

function chatKeyOf(m: InboxMessage): string {
  return `${m.platform}\u0000${m.account}\u0000${m.conversationId}`
}

function safeRead(read: ChatRead, m: InboxMessage): DbMessage[] {
  try {
    return read(m.platform, m.account, m.conversationId, CONVERSATION_LINES)
  } catch {
    return []
  }
}

function safeWhoLine(platform: string, account: string, conversationId: string): string | null {
  try {
    const line = pipelineLine(platform, account, conversationId)
    return line ? `  log's read of them:${line.slice(1)}` : null
  } catch {
    return null
  }
}

function safeLogSent(platform: string): (id: string) => boolean {
  try {
    const ids = sentByLogIds(db(), [platform])
    return (id) => sentByLog(ids, platform, id)
  } catch {
    return () => false
  }
}

function safeByHand(reader: string, skipKeys?: ReadonlySet<string>): string | null {
  try {
    return readByHand(reader, { handle: db, now: () => Date.now(), ...(skipKeys?.size ? { skipKeys } : {}) }).text
  } catch {
    return null
  }
}

function safeMention(reader: string): MentionRead {
  try {
    return readMentions(reader, { ...mentionDeps, mayTake: (who, row) => mayTakeMention(who, row) })
  } catch {
    return { rows: [], text: null }
  }
}

function safeAsks(reader: string): CardAsksRead {
  try {
    return takeAsks(reader)
  } catch {
    return { asks: [], text: null }
  }
}

function safeChain(replyToKey: string, depth: number, before?: { at: string; key?: string; chatId?: string }): ThreadRead {
  try {
    return replyChainOf(replyToKey, depth, undefined, before)
  } catch {
    return { turns: [], complete: true, earlier: false }
  }
}

export function replyLines(live: readonly InboxMessage[], shown: readonly DbMessage[], chain: ReplyChain = safeChain): string[] {
  const shownIds = new Set(shown.map((r) => r.id))
  const lines: string[] = []
  for (const m of live) {
    if (!m.replyTo || m.replyTo === m.id) continue
    const chatId = chatIdOf(m.platform, m.account, m.conversationId)
    const read = chain(`${chatId}:${m.replyTo}`, THREAD_TURNS, { at: m.at, chatId, ...(m.id ? { key: `${chatId}:${m.id}` } : {}) })
    const parent = read.turns.find((t) => t.id === read.answers)
    const said = `${m.with}'s message at ${localTime(m.at)}`
    if (!read.turns.length) {
      if (!read.complete) lines.push(`  ${said} replies to a message the .db doesn't hold (context incomplete): read the chat with the platform's read tool before answering`)
      continue
    }
    const hidden = threadLines(read, { indent: '  ', title: `${said} replies in this thread (oldest first)`, skip: shownIds, time: localTime })
    if (hidden.length) lines.push(...hidden, ...(parent && shownIds.has(parent.id) ? [`    (what it answers is ${parent.fromOwner ? 'the owner' : parent.who}'s message from ${parent.at ? localTime(parent.at) : 'above'}, shown above)`] : []))
    else if (parent) lines.push(`  ${said} replies to ${parent.fromOwner ? 'the owner' : parent.who}'s message from ${parent.at ? localTime(parent.at) : 'above'}: "${turnText(parent, 80)}"`)
  }
  return lines
}

function rowText(r: DbMessage): string {
  const judged = r.fromMe ? null : judgeText(r.text ?? '')
  if (judged?.verdict === 'held') return heldText(judged, (r.text ?? '').length)
  const text = r.text || (r.attachments?.length ? `[${r.attachments.map((a) => a.name).join(', ')}]` : '(no text)')
  return text.replace(/\s+/g, ' ').slice(0, 240)
}

export function againstTheDb(messages: readonly InboxMessage[], read: ChatRead = chatMessages, whoLine: WhoLine = safeWhoLine, logSent: LogSent = safeLogSent, chain: ReplyChain = safeChain): { fresh: InboxMessage[]; behind: InboxMessage[]; conversations: string[] } {
  const chats = new Map<string, InboxMessage[]>()
  for (const m of messages) chats.set(chatKeyOf(m), [...(chats.get(chatKeyOf(m)) ?? []), m])
  const fresh: InboxMessage[] = []
  const behind: InboxMessage[] = []
  const conversations: string[] = []
  for (const group of chats.values()) {
    const rows = safeRead(read, group[0])
    const lastOwn = [...rows].reverse().find((r) => r.fromMe)
    const ownMs = lastOwn ? Date.parse(lastOwn.at) : NaN
    const isBehind = (m: InboxMessage) => Number.isFinite(ownMs) && Date.parse(m.at) < ownMs
    const live = group.filter((m) => !isBehind(m))
    behind.push(...group.filter(isBehind))
    fresh.push(...live)
    if (!live.length || !rows.length) continue
    const { with: who, platform, account, conversationId } = group[0]
    const byLog = rows.some((r) => r.fromMe) ? logSent(platform) : () => false
    conversations.push([
      `>>> THE CONVERSATION WITH ${who}${placeLabel(group[0])} NOW (${platform} ${account}, chat ${conversationId}), read from the .db as this turn starts, newest last. Answer this, not the single lines above: everything they sent since the owner last wrote is the context.`,
      ...rows.map((r) => `  ${localTime(r.at)} ${r.fromMe ? (byLog(r.id) ? 'the owner (sent by log)' : 'the owner (by hand)') : r.from}: ${rowText(r)}`),
      ...replyLines(live, rows, chain),
      ...[whoLine(platform, account, conversationId)].filter((l): l is string => Boolean(l)),
    ].join('\n'))
  }
  return { fresh, behind, conversations }
}

export function otherWaitingContext(read: () => WaitingReport = () => readWaitingOutside('twitter')): string | null {
  try {
    const report = read()
    const owed = report.waiting.filter((w) => w.owed === 'asked' || w.owed === 'waiting')
    if (!owed.length) return null
    const counts = [...new Set(owed.map((w) => w.platform))].sort().map((platform) => `${platform} ${owed.filter((w) => w.platform === platform).length}`).join(', ')
    const shown = [...owed].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, WAITING_LINES)
    return [
      `Waiting on the owner outside X, from log.db (nothing was fetched for this): ${owed.length} chat${owed.length === 1 ? '' : 's'} (${counts})${owed.length > shown.length ? `, the newest ${shown.length}` : ''}:`,
      ...shown.map((w) => `  ${w.who} on ${w.platform} ${w.account} at ${localTime(w.at)} (${w.why ?? w.kind}): "${w.said}"`),
      '  `inboxWaiting` lists every platform in full.',
    ].join('\n')
  } catch {
    return null
  }
}

export function behindLine(behind: readonly InboxMessage[]): string | null {
  if (!behind.length) return null
  const who = [...new Set(behind.map((m) => `${m.with} (${m.platform}, chat ${m.conversationId})`))].join(', ')
  return `>>> ALREADY BEHIND THE OWNER'S LAST MESSAGE (${behind.length}): ${who}. They landed late and the owner wrote in that chat after them, so there is nothing to answer and nothing to report one by one.`
}

export function readPending(reader: string, options: { stored?: boolean; conversations?: boolean; read?: ChatRead; byHand?: (reader: string) => string | null; mention?: (reader: string) => MentionRead | string | null; asks?: (reader: string) => CardAsksRead } = {}): PendingRead {
  const alerts = takeAlerts(reader)
  const judged = judgedMessages(withoutIgnored(takePending(reader)).map((m) => ({ ...m, text: inboxTextWithVoiceNotes(m) })))
  const messages = judged.messages
  const { fresh, behind, conversations } = againstTheDb(messages, options.read)
  const loud = [...(alerts.some((a) => a.startsWith(SECOND_WATCHER)) ? [ONE_PROCESS_LINE] : []), ...alerts].join('\n')
  const rawMention = options.mention ? options.mention(reader) : safeMention(reader)
  const mention: MentionRead = typeof rawMention === 'string' ? { rows: [], text: rawMention } : rawMention ?? { rows: [], text: null }
  const skipKeys = mention.rows.length ? new Set(mention.rows.map((r) => r.messageKey)) : undefined
  const hand = options.byHand ? options.byHand(reader) : safeByHand(reader, skipKeys)
  const asked = options.asks ? options.asks(reader) : safeAsks(reader)
  const text = [asked.text, loud, judged.alerts.join('\n'), inboxContext(fresh), mention.text, hand, ...(options.conversations ? conversations : []), behindLine(behind), ...(options.stored ? [storedInboxContext(twitterAccounts()), otherWaitingContext()] : [])].filter(Boolean).join('\n\n')
  return { reader, messages, alerts, mentions: mention.rows, asks: asked.asks, text: text || null }
}
