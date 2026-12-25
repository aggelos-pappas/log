import { join } from 'node:path'
import { twitterStateRoot } from '../../../directApi/engine/index'
import { storeRead } from '../../../inbox/catchUp/index'
import { HAPPENED } from '../../../inbox/lastWord/types'
import { checkFence, db, immediate } from '../../../inbox/store/index'
import { readEngineStore } from '../../../storage/engineStore/index'
import { insertEventRow, messageEditedEvent, messageKeyOf } from '../../../storage/platform/index'
import { LOST_LINK, PLACEHOLDER, SURFACE_DAYS, TWIN_MS, WAKES_AGENT_MS } from './types'
import type { StoredXchat, Surfaced } from './types'

export function surfaceStored(account: string, now: Date, state: StoredXchat | null = readEngineStore<StoredXchat>('xInbox', account, join(twitterStateRoot(), account, 'inboxSync.json'), db())): Surfaced {
  const out: Surfaced = { added: 0, repaired: 0 }
  if (!state?.userId || !state.xchat) return out
  const me = String(state.userId)
  const since = now.getTime() - SURFACE_DAYS * 86_400_000
  const inInbox = db().prepare('SELECT text FROM messages WHERE messageKey = ?')
  const twin = db().prepare("SELECT 1 FROM events WHERE platform = 'twitter' AND account = ? AND conversationId = ? AND type = 'ownMessage' AND text = ? AND sourceAtMs BETWEEN ? AND ? LIMIT 1")
  for (const [conversationId, chat] of Object.entries(state.xchat)) {
    for (const m of chat.messages ?? []) {
      const sentAt = Number(m.time_ms ?? 0)
      if (m.text == null || !m.text.trim() || !m.event_id || sentAt < since || PLACEHOLDER.test(m.text)) continue
      const id = String(m.event_id)
      const key = messageKeyOf('twitter', account, conversationId, id)
      if (!key) continue
      const text = m.text
      const held = inInbox.get(key) as { text: string } | null
      if (held) {
        if (!PLACEHOLDER.test(held.text) && !(LOST_LINK.test(held.text) && !LOST_LINK.test(text))) continue
        const edited = immediate((handle) => {
          checkFence(handle, 'twitter', account)
          return insertEventRow(handle, messageEditedEvent({ platform: 'twitter', account, conversationId }, key, text, now.toISOString()), now)
        })
        if (edited) out.repaired++
        continue
      }
      const senderId = String(m.sender_id ?? '')
      const fromMe = senderId === me
      if (fromMe && twin.get(account, conversationId, text, sentAt - TWIN_MS, sentAt + TWIN_MS)) continue
      const fresh = now.getTime() - sentAt < WAKES_AGENT_MS && !HAPPENED.test(text)
      if (storeRead('twitter', account, conversationId, 'xchat', { id, at: new Date(sentAt).toISOString(), from: chat.handles?.[senderId] ?? (senderId || '?'), senderId, fromMe, text, content: m.content }, now, fresh ? 'catchUp' : 'backfill')) out.added++
    }
  }
  return out
}
