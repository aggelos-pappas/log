import { chatMessages } from '../../inbox/dbRead/index.ts'
import type { DbMessage } from '../../inbox/dbRead/types.ts'
import { db } from '../../inbox/store/index.ts'
import { CARD_LIMITS, THREAD_BLOCK } from '../cards/types.ts'
import type { ThreadFrom, ThreadMessage } from '../cards/types.ts'
import { DB_PLATFORM } from './types.ts'
import type { ThreadFillDeps, ThreadFillResult } from './types.ts'

type Raw = Record<string, unknown>

const bare = (who: string): string => who.replace(/^@/, '').trim().toLowerCase()

function xPairForms(conversationId: string): string[] {
  const parts = conversationId.split(/[-:]/)
  if (parts.length !== 2 || !parts.every((p) => /^\d+$/.test(p))) return [conversationId]
  const [a, b] = parts
  return [`${a}-${b}`, `${a}:${b}`, `${b}-${a}`, `${b}:${a}`]
}

export function dmChatsWith(platform: string, account: string, who: string): string[] {
  const handle = db()
  const name = bare(who)
  const named = handle.prepare("SELECT conversationId FROM chats WHERE platform = ? AND account = ? AND kind = 'dm' AND lower(name) = ?").all(platform, account, name) as { conversationId: string }[]
  const sent = handle
    .prepare("SELECT DISTINCT c.conversationId FROM identities i JOIN messages m ON m.senderPlatform = i.platform AND m.senderUserId = i.userId JOIN chats c ON c.chatId = m.chatId WHERE i.platform = ? AND lower(i.handle) = ? AND c.account = ? AND c.kind = 'dm'")
    .all(platform, name, account) as { conversationId: string }[]
  const found = [...new Set([...named, ...sent].map((r) => r.conversationId))]
  if (!found.length) return []
  const forms = [...new Set(found.flatMap(xPairForms))]
  const known = handle.prepare('SELECT 1 FROM chats WHERE platform = ? AND account = ? AND conversationId = ?')
  return forms.filter((id) => known.get(platform, account, id))
}

export const THREAD_FILL_DEPS: ThreadFillDeps = { chatsWith: dmChatsWith, read: chatMessages }

function dayOf(at: Date, now: Date, timeZone?: string): string {
  const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone })
  const key = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(d)
  if (key(at) === key(now)) return 'Today'
  if (key(at) === key(new Date(now.getTime() - 86_400_000))) return 'Yesterday'
  return fmt.format(at)
}

function fileNames(m: DbMessage): string[] {
  return (m.attachments ?? []).map((a) => (a.name ?? a.type ?? 'file').slice(0, 80)).slice(0, 6)
}

export function threadMessagesOf(rows: readonly DbMessage[], deps: Pick<ThreadFillDeps, 'timeZone' | 'now'> = {}): ThreadMessage[] {
  const now = deps.now ?? new Date()
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: deps.timeZone })
  return rows.flatMap((m) => {
    const at = new Date(m.at)
    const files = fileNames(m)
    const text = m.text.trim().slice(0, CARD_LIMITS.quote)
    if (!text && !files.length) return []
    return [{ ...(m.fromMe ? { mine: true } : { who: m.from }), text, when: time.format(at), day: dayOf(at, now, deps.timeZone), ...(files.length ? { files } : {}) }]
  })
}

export function readThread(from: ThreadFrom, deps: ThreadFillDeps): DbMessage[] {
  const platform = DB_PLATFORM[from.platform] ?? from.platform
  const limit = Math.min(from.limit ?? CARD_LIMITS.threadRead, CARD_LIMITS.messages)
  const seen = new Set<string>()
  return deps
    .chatsWith(platform, from.account, from.with)
    .flatMap((id) => deps.read(platform, from.account, id, limit))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .filter((m) => {
      const key = `${m.fromMe ? 1 : 0}|${m.at.slice(0, 16)}|${m.text}`
      if (seen.has(m.id) || seen.has(key)) return false
      seen.add(m.id)
      seen.add(key)
      return true
    })
    .slice(-limit)
}

export function fillThreads(blocks: readonly unknown[], deps: ThreadFillDeps = THREAD_FILL_DEPS): ThreadFillResult {
  const dropped: ThreadFillResult['dropped'] = []
  const out = blocks.flatMap((raw, i) => {
    const block = raw as Raw
    if (!block || block.type !== THREAD_BLOCK || !block.from || Array.isArray(block.messages)) return [raw]
    const from = block.from as ThreadFrom
    try {
      const messages = threadMessagesOf(readThread(from, deps), deps)
      if (!messages.length) {
        dropped.push({ path: `${i}.from`, why: `log.db holds no chat with ${from.with} on ${from.platform} ${from.account}` })
        return []
      }
      return [{ ...block, messages }]
    } catch (error) {
      dropped.push({ path: `${i}.from`, why: `log.db read failed: ${(error as Error).message}` })
      return []
    }
  })
  return { blocks: out, dropped }
}
