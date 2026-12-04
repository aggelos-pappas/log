import { CHANNEL_SAID_LINES } from './types'
import type { ChannelGate, ChannelHeld, ChannelMessage } from './types'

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
