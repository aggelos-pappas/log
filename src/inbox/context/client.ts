import { partiesOf } from '../claims/index'
import { mediaLine, mediaOf } from '../../media/describer/index'
import { chatEvents, db } from '../store/index'
import { sameChatId } from '../../twitter/dm/person/client'
import { PLACEHOLDER } from '../../twitter/dm/stored/types'
import type { StoredEvent } from '../store/index'
import type { ChatContext, ContextMessage, Who } from './types'

function payloadOf(row: StoredEvent): Record<string, unknown> {
  try {
    return JSON.parse(row.payload) as Record<string, unknown>
  } catch {
    return {}
  }
}

function textNow(row: StoredEvent): string {
  const key = (row as StoredEvent & { messageKey?: string | null }).messageKey
  if (!key || !PLACEHOLDER.test(row.text)) return row.text
  const held = db().prepare('SELECT text FROM messages WHERE messageKey = ?').get(key) as { text: string } | null
  return held?.text && !PLACEHOLDER.test(held.text) ? held.text : row.text
}

function isTheirs(platform: string, row: StoredEvent, payload: Record<string, unknown>, who: Who): boolean {
  const handle = who.handle?.replace(/^@/, '').toLowerCase() ?? null
  if (row.type === 'notification') return (!!who.userId && String(payload.userId ?? '') === who.userId) || (!!handle && String(payload.handle ?? row.withWho).toLowerCase() === handle)
  if (who.conversationId && sameChatId(platform, row.conversationId, who.conversationId)) return true
  if (who.userId && partiesOf(platform, row.conversationId).includes(who.userId)) return true
  if (row.type === 'ownMessage' && (who.userId || partiesOf(platform, row.conversationId).length !== 2)) return false
  return !!handle && row.withWho.replace(/^@/, '').toLowerCase() === handle
}

export function chatContextOf(platform: string, account: string, who: Who, since = ''): ChatContext {
  const messages: ContextMessage[] = []
  const activity: Record<string, unknown>[] = []
  const rows = chatEvents(platform, account, () => true, since)
  const media = mediaOf(rows.map((r) => r.eventId))
  for (const row of rows) {
    const payload = payloadOf(row)
    if (!isTheirs(platform, row, payload, who)) continue
    if (row.type === 'notification') activity.push(payload)
    else messages.push({ id: row.eventId, conversationId: row.conversationId, senderId: row.type === 'ownMessage' ? 'me' : row.withWho, text: textNow(row), time: row.sourceAt || row.receivedAt, fromMe: row.type === 'ownMessage', source: row.source, mediaLines: (media.get(row.eventId) ?? []).map(mediaLine) })
  }
  return { messages, activity }
}
