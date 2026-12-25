import type { PlatformAccount, PlatformEngineSpec } from '../session/index'
import type { CatchUpResult, PlatformRead } from '../../inbox/catchUp/index'
import { storeRead } from '../../inbox/catchUp/index'
import { addPending } from '../../inbox/watch/index'
import type { InboxMessage } from '../../inbox/watch/index'
import { positionsOf, recordPosition } from '../../inbox/store/index'
import type { GapRow } from '../../inbox/store/index'
import { carried } from '../../media/content/read'
import type { FeedEvent, FeedStored } from './types'

export function feedMessageOf(platform: string, account: string, event: FeedEvent, now: Date): InboxMessage {
  const message = { platform, account, conversationId: String(event.chat), with: String(event.from ?? '?'), text: String(event.text ?? ''), at: String(event.at), box: 'dm', seenAt: now.toISOString(), ...(event.id ? { id: String(event.id) } : {}), ...(event.fromId ? { senderId: String(event.fromId) } : {}), ...(event.title ? { chatName: event.title } : {}), ...(event.attachments?.length ? { attachments: event.attachments } : {}), ...carried(event.content) }
  return message as InboxMessage
}

export function storeFeedEvent(platform: string, account: string, event: FeedEvent, now: Date, source: 'live' | 'catchUp' = 'live'): FeedStored {
  if (event.type !== 'message' || !event.chat || !event.at) return 'skipped'
  if (event.fromMe || event.quiet) {
    storeRead(platform, account, event.chat, 'dm', { id: event.id, at: event.at, from: event.fromMe ? 'me' : event.from ?? '?', fromId: event.fromId ?? null, fromMe: event.fromMe === true, bot: event.bot === true && !event.fromMe, text: event.text ?? '', chatName: event.title ?? null, ...(event.attachments?.length ? { attachments: event.attachments } : {}), content: event.content } as Parameters<typeof storeRead>[4], now, event.fromMe ? source : 'backfill')
    return event.fromMe ? 'own' : 'kept'
  }
  addPending([feedMessageOf(platform, account, event, now)])
  return 'pushed'
}

export function feedPosition(platform: string, account: string): number | null {
  const held = Number(positionsOf(platform, account)[''] ?? '')
  return Number.isFinite(held) && held > 0 ? held : null
}

export function recordFeedPosition(platform: string, account: string, event: FeedEvent, now: Date): void {
  const at = event.type === 'open' ? event.position : event.type === 'message' ? Date.parse(String(event.at)) : Number.NaN
  if (typeof at !== 'number' || !Number.isFinite(at) || at <= (feedPosition(platform, account) ?? 0)) return
  recordPosition(platform, account, String(at), '', now)
}

export async function feedCatchUp(platform: string, account: PlatformAccount, gap: GapRow, read: PlatformRead, now: Date = new Date()): Promise<CatchUpResult> {
  const held = feedPosition(platform, account.accountName)
  const behind = Date.parse(gap.fromAt)
  const since = held && behind ? Math.min(held, behind) : held
  const run = read(account, { action: 'catchUp', since, catchUp: true } as PlatformEngineSpec)
  if (!run.answer.ok) return { appended: 0, refused: `reading what is new: ${run.answer.code ?? 'refused'}: ${run.answer.detail ?? ''}` }
  const messages = (run.answer.messages as FeedEvent[] | undefined) ?? []
  const told = messages.map((m) => storeFeedEvent(platform, account.accountName, { ...m, type: 'message' }, now, 'catchUp'))
  recordFeedPosition(platform, account.accountName, { type: 'open', position: Number(run.answer.position) }, now)
  const pushed = told.filter((t) => t === 'pushed').length
  return { appended: messages.length, detail: since ? `${messages.length} message(s) since the gap opened, ${pushed} of them for the inbox${run.answer.more ? '; there were more than one catch-up reads, the oldest were left' : ''}` : `no saved position yet (behind since ${gap.fromAt}), so it starts from now` }
}
