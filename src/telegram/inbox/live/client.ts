import { carried } from '../../../media/content/read'
import type { PlatformAccount, PlatformEngineSpec } from '../../../platformKit/session/index'
import type { CatchUpResult, PlatformRead } from '../../../inbox/catchUp/index'
import { storeRead } from '../../../inbox/catchUp/index'
import { addPending } from '../../../inbox/watch/index'
import type { InboxMessage } from '../../../inbox/watch/index'
import { afterGap, db, positionsOf, recordPosition, rememberPerson } from '../../../inbox/store/index'
import { ownerNamesFor } from '../../../inbox/lastWord/index'
import { mentionsOwner } from '../../../inbox/owed/index'
import type { OwnerNames } from '../../../inbox/owed/index'
import { chatIdOf } from '../../../storage/platform/index'
import type { GapRow } from '../../../inbox/store/index'
import { ACTIVE_DAYS, CHANNEL_SCOPE, SERVICE_CHAT, SIZE_SCOPE, SMALL_GROUP_MEMBERS, STATE_SCOPE } from './types'
import type { TelegramEvent, TelegramStored } from './types'

export function boxOf(event: TelegramEvent): string {
  if (event.kind === 'user' || event.kind === 'bot' || String(event.chat ?? '').startsWith('user:')) return 'dm'
  if (event.mentioned) return 'mention'
  return event.kind === 'channel' ? 'channel' : 'group'
}

export function alwaysTaken(event: TelegramEvent): boolean {
  if (event.fromMe) return false
  if (boxOf(event) === 'dm') return event.kind !== 'bot' && event.chat !== SERVICE_CHAT
  return event.mentioned === true
}

export function smallGroup(event: TelegramEvent): boolean {
  return boxOf(event) !== 'dm' && event.kind !== 'channel' && typeof event.members === 'number' && event.members <= SMALL_GROUP_MEMBERS
}

export function recordSizes(account: string, sizes: Readonly<Record<string, number | null | undefined>>, now: Date): void {
  const saved = positionsOf('telegram', account)
  for (const [chat, members] of Object.entries(sizes)) {
    if (typeof members !== 'number' || members <= 0 || chat.startsWith('user:')) continue
    if (saved[`${SIZE_SCOPE}${chat}`] !== String(members)) recordPosition('telegram', account, String(members), `${SIZE_SCOPE}${chat}`, now)
  }
}

export function withSavedSize(account: string, event: TelegramEvent): TelegramEvent {
  if (typeof event.members === 'number' || !event.chat || boxOf(event) === 'dm') return event
  const saved = Number(positionsOf('telegram', account)[`${SIZE_SCOPE}${event.chat}`] ?? '')
  return saved > 0 ? { ...event, members: saved } : event
}

export function sizesWanted(account: string, now: Date, days: number = ACTIVE_DAYS): string[] {
  const since = now.getTime() - days * 24 * 60 * 60 * 1000
  const rows = db().prepare("SELECT DISTINCT c.conversationId AS chat FROM chats c JOIN messages m ON m.chatId = c.chatId WHERE c.platform = 'telegram' AND c.account = ? AND c.conversationId NOT LIKE 'user:%' AND m.fromOwner = 1 AND m.sentAtMs >= ?").all(account, since) as { chat: string }[]
  const saved = positionsOf('telegram', account)
  return rows.map((r) => r.chat).filter((chat) => !saved[`${SIZE_SCOPE}${chat}`])
}

export function pushBoxOf(event: TelegramEvent, active: boolean, me: () => OwnerNames): string | null {
  if (event.fromMe) return null
  if (alwaysTaken(event)) return boxOf(event)
  if (!active) return null
  if (boxOf(event) === 'dm') return 'dm'
  if (mentionsOwner(String(event.text ?? ''), me())) return 'mention'
  return smallGroup(event) ? 'group' : null
}

export function inboxMessageOf(account: string, event: TelegramEvent, now: Date, box: string = boxOf(event)): InboxMessage {
  const message = { platform: 'telegram', account, conversationId: String(event.chat), with: String(event.from ?? '?'), text: String(event.text ?? ''), at: String(event.at || now.toISOString()), box, seenAt: now.toISOString(), ...(event.id ? { id: String(event.id) } : {}), ...(event.fromId ? { senderId: String(event.fromId) } : {}), ...(event.replyTo ? { replyTo: String(event.replyTo) } : {}), chatName: event.title ?? null, ...carried(event.content) }
  return message as InboxMessage
}

export function ownerActiveIn(account: string, chat: string, now: Date, days: number = ACTIVE_DAYS): boolean {
  const since = now.getTime() - days * 24 * 60 * 60 * 1000
  const row = db().prepare('SELECT 1 AS hit FROM messages WHERE chatId = ? AND fromOwner = 1 AND sentAtMs >= ? LIMIT 1').get(chatIdOf('telegram', account, chat), since) as { hit: number } | null
  return !!row
}

export function storeTelegramEvent(account: string, given: TelegramEvent, now: Date, source: 'live' | 'catchUp' = 'live'): TelegramStored {
  if (given.type !== 'message' || !given.chat || !given.at) return 'skipped'
  const event = { ...withSavedSize(account, given), chat: given.chat, at: given.at }
  recordSizes(account, { [event.chat]: given.members }, now)
  const box = boxOf(event)
  const read = { id: event.id, at: event.at, from: event.fromMe ? 'me' : event.from ?? '?', fromId: event.fromId ?? null, fromMe: event.fromMe === true, text: event.text ?? '', chatName: event.title ?? null, content: event.content }
  if (event.fromMe) {
    storeRead('telegram', account, event.chat, box, read, now, source)
    return 'own'
  }
  const active = ownerActiveIn(account, event.chat, now)
  const pushed = pushBoxOf(event, active, () => ownerNamesFor('telegram', account))
  if (pushed) {
    addPending([inboxMessageOf(account, event, now, pushed)])
    return 'pushed'
  }
  if (!active) return 'notActive'
  storeRead('telegram', account, event.chat, box, read, now, 'backfill')
  return 'kept'
}

export function recordTelegramPosition(account: string, event: TelegramEvent, now: Date): void {
  if (event.type !== 'message' || !event.chat) return
  if (typeof event.pts === 'number' && event.pts > 0) recordPosition('telegram', account, JSON.stringify({ pts: event.pts, date: event.date ?? null }), STATE_SCOPE, now)
  if (event.chat.startsWith(CHANNEL_SCOPE) && event.id) recordPosition('telegram', account, String(event.id), event.chat, now)
}

export function rememberOwner(account: string, event: TelegramEvent, now: Date): void {
  if (event.type !== 'open' || !event.own) return
  const name = event.ownHandle ?? event.ownName
  if (name) rememberPerson('telegram', account, event.own.replace(/^user:/, ''), name, event.ownName ?? null, now)
}

export function recordOpenPosition(account: string, event: TelegramEvent, now: Date): void {
  if (event.type !== 'open' || typeof event.pts !== 'number') return
  if (positionsOf('telegram', account)[STATE_SCOPE]) return
  recordPosition('telegram', account, JSON.stringify({ pts: event.pts, date: event.date ?? null }), STATE_SCOPE, now)
}

export async function telegramCatchUp(account: PlatformAccount, gap: GapRow, read: PlatformRead, now: Date = new Date()): Promise<CatchUpResult> {
  const positions = positionsOf('telegram', account.accountName)
  const channels = Object.fromEntries(Object.entries(positions).filter(([scope]) => scope.startsWith(CHANNEL_SCOPE)))
  const run = read(account, { action: 'catchUp', state: positions[STATE_SCOPE] ?? null, channels, sizesWanted: sizesWanted(account.accountName, now), catchUp: true } as PlatformEngineSpec)
  if (!run.answer.ok) return { appended: 0, refused: `updates.getDifference: ${run.answer.code ?? 'refused'}: ${run.answer.detail ?? ''}` }
  const messages = ((run.answer.messages as TelegramEvent[] | undefined) ?? []).filter((m) => afterGap(m.at, gap.fromAt))
  recordSizes(account.accountName, (run.answer.sizes as Record<string, number> | undefined) ?? {}, now)
  let appended = 0
  for (const m of messages) if (['pushed', 'kept', 'own'].includes(storeTelegramEvent(account.accountName, m, now, 'catchUp'))) appended++
  const state = run.answer.state as { pts?: number; date?: number } | undefined
  if (state?.pts) recordPosition('telegram', account.accountName, JSON.stringify(state), STATE_SCOPE, now)
  for (const [chat, id] of Object.entries((run.answer.channels as Record<string, string> | undefined) ?? {})) recordPosition('telegram', account.accountName, String(id), chat, now)
  const how = run.answer.hadPosition ? `Telegram's difference since the saved position${run.answer.tooLong ? ' was too long to give in full, so the channels were read instead' : ''}` : 'no saved position yet, so only the channels with a saved message were read'
  return { appended, detail: `${how}: ${messages.length} message(s) after the gap, ${Object.keys(channels).length} channel(s) checked` }
}
