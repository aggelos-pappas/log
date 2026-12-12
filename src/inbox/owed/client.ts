import { OWED_NAME_MIN, OWED_RANK, OWED_RECENT_MS } from './types'
import type { Owed, OwedMessage, OwedTier, OwnerNames } from './types'

const ASK = /\?|\b(can|could|would|will|did|do|are|have|were|is|r) (you|u|ya)\b|\blet me know\b|\bany (update|news)\b|\bwhere (are|r) (you|u)\b|\b(you|u) (there|around|free|up)\b|\bthoughts\b|\bping(ing)? (you|u)\b|\bwyd\b|\bcheck(ing)? in\b|\bwhen (are|can|will|do)\b|\btouch base\b|\breach(ing)? out\b|\bget back to (me|us)\b|\bhit me up\b|\b(call|dm|message) me\b|\blmk\b/i

const LINK_ONLY = /^\s*(<?https?:\/\/\S+>?\s*)+$/i

const BROADCAST = /^\s*(#{1,3}\s|\*\*|\[Forwarded\]|>\s)/

const PLATFORM_SENDER = /^(discord|x|twitter|instagram|telegram|slack)$/i

const withoutLinks = (text: string): string => text.replace(/<?https?:\/\/\S+>?/g, ' ')

const escaped = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function asksSomething(text: string): boolean {
  return ASK.test(withoutLinks(text))
}

export function broadcast(message: Pick<OwedMessage, 'text' | 'senderLabel'>): boolean {
  return BROADCAST.test(message.text) || PLATFORM_SENDER.test(message.senderLabel ?? '')
}

export function linkOnly(text: string): boolean {
  return LINK_ONLY.test(text)
}

export function mentionsOwner(text: string, me: OwnerNames): boolean {
  const lower = text.toLowerCase()
  if (me.ids.some((id) => id && (lower.includes(`<@${id}>`) || lower.includes(`<@!${id}>`) || lower.includes(`@${id.toLowerCase()}`)))) return true
  if (me.handles.some((handle) => handle.length >= OWED_NAME_MIN && new RegExp(`(^|[^a-z0-9_])@?${escaped(handle.toLowerCase())}(?![a-z0-9_])`).test(lower))) return true
  return me.names.some((name) => name.length >= OWED_NAME_MIN && new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped(name.toLowerCase())}(?![\\p{L}\\p{N}_])`, 'u').test(lower))
}

export function ownerNamesFrom(handles: readonly (string | null | undefined)[], displayNames: readonly (string | null | undefined)[], ids: readonly (string | null | undefined)[]): OwnerNames {
  const clean = (list: readonly (string | null | undefined)[]) => [...new Set(list.map((v) => String(v ?? '').replace(/^@/, '').trim()).filter(Boolean))]
  const names = clean(displayNames)
  const firsts = names.map((name) => name.split(/\s+/)[0] ?? '').filter((word) => word.length >= OWED_NAME_MIN)
  return { handles: clean(handles), names: [...new Set([...names, ...firsts])], ids: clean(ids) }
}

export function owedOf(kind: 'dm' | 'group' | 'channel', messages: readonly OwedMessage[], me: OwnerNames): Owed | null {
  let mine = -1
  messages.forEach((m, at) => {
    if (m.fromOwner) mine = at
  })
  const theirs = messages.slice(mine + 1).filter((m) => !m.fromOwner)
  const latest = theirs.at(-1)
  if (!latest) return null
  const newestFirst = [...theirs].reverse()
  const pick = (m: OwedMessage, tier: OwedTier, why: string): Owed => ({ tier, why, said: m.text, who: m.senderLabel, at: m.at })
  const bots = theirs.every((m) => m.bot)
  const noise = theirs.every((m) => m.bot || linkOnly(m.text))
  if (kind === 'dm') {
    if (noise) return pick(latest, 'noise', bots ? 'a bot notice' : 'only a link')
    if (theirs.every((m) => m.bot || linkOnly(m.text) || broadcast(m))) return pick(latest, 'noise', 'a broadcast or platform notice')
    const asking = newestFirst.find((m) => asksSomething(m.text))
    return asking ? pick(asking, 'asked', 'asked you something') : pick(latest, 'waiting', 'wrote last')
  }
  const named = newestFirst.find((m) => !m.bot && mentionsOwner(m.text, me))
  if (named) return pick(named, 'asked', `${named.senderLabel ?? 'someone'} named you`)
  if (noise) return pick(latest, 'noise', bots ? 'a bot notice' : 'only a link')
  return pick(latest, 'chatter', 'group talk, not to you')
}

export function rankOwed<T extends { owed?: Owed | null; lastAt: string }>(list: readonly T[], now: number = Date.now(), recentMs: number = OWED_RECENT_MS): T[] {
  const tiers = Object.keys(OWED_RANK).length
  const rank = (item: T) => OWED_RANK[item.owed?.tier ?? 'waiting'] + (now - Date.parse(item.lastAt) > recentMs ? tiers : 0)
  return [...list].sort((a, b) => rank(a) - rank(b) || Date.parse(b.lastAt) - Date.parse(a.lastAt))
}
