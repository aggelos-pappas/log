import { CHANNEL_LATE_HOURS, CHANNEL_MAX_LINES, CHANNEL_REPEAT_SHARE, CHANNEL_SAID_LINES } from './types'
import type { ChannelGate, ChannelHabits, ChannelHeld, ChannelMessage } from './types'

const MENTION = /^\s*<@!?(\d{15,22})>\s*/

function heldOf(message: ChannelMessage): ChannelHeld {
  return { ...(message.id ? { id: String(message.id) } : {}), fromMe: !!message.fromMe, text: String(message.text ?? ''), time: String(message.at ?? ''), senderId: String(message.from ?? 'someone') }
}

export function channelGateOf(text: string, messages: readonly ChannelMessage[], room: string, replyTo: string | null = null): ChannelGate {
  const said = messages.filter((m) => String(m.text ?? '').trim() && !m.bot)
  const lastId = messages.length ? String(messages[messages.length - 1].id ?? '') || null : null
  const mention = MENTION.exec(text)
  const repliedTo = replyTo ? messages.find((m) => String(m.id ?? '') === replyTo && !m.fromMe) : undefined
  const tag = repliedTo?.fromId ? [mention?.[0] ?? '', String(repliedTo.fromId)] : mention
  const body = mention ? text.slice(mention[0].length) : text
  const theirs = tag ? said.filter((m) => m.fromId === tag[1] && !m.fromMe) : []
  if (!tag || !theirs.length) {
    const others = said.filter((m) => !m.fromMe)
    return { to: room, text: body, said: others.slice(-CHANNEL_SAID_LINES).map((m) => `${m.from ?? 'someone'}: ${m.text}`).join('\n'), held: said.map(heldOf), lastId, tagged: false }
  }
  const ids = new Set(theirs.map((m) => String(m.id ?? '')).filter(Boolean))
  const mine = said.filter((m) => m.fromMe && (String(m.text ?? '').includes(`<@${tag[1]}>`) || (m.replyTo && ids.has(String(m.replyTo)))))
  const thread = [...theirs, ...mine].sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')))
  const lastMine = thread.map((m) => !!m.fromMe).lastIndexOf(true)
  const open = thread.slice(lastMine + 1).filter((m) => !m.fromMe)
  return { to: String(theirs[theirs.length - 1].from ?? room), text: body, said: open.slice(-CHANNEL_SAID_LINES).map((m) => String(m.text)).join('\n'), held: thread.map(heldOf), lastId, tagged: true }
}

const FILLER = new Set(['the', 'and', 'then', 'that', 'thats', 'this', 'with', 'for', 'you', 'your', 'its', 'but', 'bro', 'lad', 'tbh', 'yeah', 'just', 'first', 'have', 'what', 'how', 'are', 'was', 'not', 'can', 'use', 'get'])

function wordsOf(text: string): string[] {
  return [...new Set(text.toLowerCase().replace(/<@!?\d+>/g, ' ').split(/[^a-z0-9.]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w.length >= 3 && !FILLER.has(w)))]
}

function sameWord(a: string, b: string): boolean {
  return a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))
}

export function channelHabitsOf(text: string, messages: readonly ChannelMessage[], replyTo: string | null, now: Date = new Date()): ChannelHabits {
  const mention = MENTION.exec(text)
  const body = mention ? text.slice(mention[0].length) : text
  const lines = text.split('\n').filter((l) => l.trim()).length
  const said = messages.filter((m) => String(m.text ?? '').trim() && !m.bot)
  const target = replyTo ? said.find((m) => String(m.id ?? '') === replyTo && !m.fromMe) : mention ? [...said].reverse().find((m) => m.fromId === mention[1] && !m.fromMe) : undefined
  const askedAt = target?.at ? String(target.at) : null
  const asked = askedAt ? Date.parse(askedAt) : NaN
  const ageHours = Number.isFinite(asked) ? Math.max(0, (now.getTime() - asked) / 3600000) : null
  const theirIds = new Set(target ? said.filter((m) => m.fromId === target.fromId).map((m) => String(m.id ?? '')).filter(Boolean) : [])
  const toSomeoneElse = (m: ChannelMessage): boolean => {
    if (m.replyTo && !theirIds.has(String(m.replyTo))) return true
    const tagged = [...String(m.text ?? '').matchAll(/<@!?(\d{15,22})>/g)].map((t) => t[1])
    return tagged.length > 0 && !tagged.includes(String(target?.fromId ?? ''))
  }
  const after = target ? said.filter((m) => !m.fromMe && m.fromId !== target.fromId && String(m.at ?? '') > String(target.at ?? '') && !toSomeoneElse(m)) : []
  const mine = wordsOf(body)
  const theirs = after.flatMap((m) => wordsOf(String(m.text ?? '')))
  const shared = mine.filter((w) => theirs.some((o) => sameWord(w, o)))
  const repeatShare = mine.length ? shared.length / mine.length : 0
  const repeats = repeatShare >= CHANNEL_REPEAT_SHARE ? after.filter((m) => wordsOf(String(m.text ?? '')).some((o) => mine.some((w) => sameWord(w, o)))).map((m) => ({ from: String(m.from ?? 'someone'), text: String(m.text ?? '') })) : []
  return { lines, tooLong: lines > CHANNEL_MAX_LINES, repeats, repeatShare, askedAt, ageHours, late: ageHours !== null && ageHours >= CHANNEL_LATE_HOURS }
}
