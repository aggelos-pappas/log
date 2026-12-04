import { getState, putState } from '../../../storage/state/index'
import { AWAY_OPEN_HOURS } from './types'
import type { ChannelMessage } from '../channelGate/types'
import type { AwayHeard, AwayLook, AwayOpening, AwayRoom, AwayRoomTarget, AwayState } from './types'

const EMPTY: AwayState = { on: null, rooms: [] }

function sameRoom(a: AwayRoomTarget, b: AwayRoomTarget): boolean {
  return a.serverId === b.serverId && (a.channelId ?? '') === (b.channelId ?? '')
}

export function awayOf(account: string): AwayState {
  const body = getState<AwayState>('discordAway', account)?.body
  return body ? { on: body.on ?? null, rooms: body.rooms ?? [] } : EMPTY
}

export function setAway(account: string, on: boolean, by: string, now: number = Date.now()): AwayState {
  const next: AwayState = { ...awayOf(account), on: on ? { by, at: new Date(now).toISOString() } : null }
  putState('discordAway', account, next, now)
  return next
}

export function addAwayRoom(account: string, target: AwayRoomTarget, by: string, now: number = Date.now()): AwayState {
  const state = awayOf(account)
  const room: AwayRoom = { ...target, by, at: new Date(now).toISOString() }
  const next: AwayState = { ...state, rooms: [...state.rooms.filter((r) => !sameRoom(r, target)), room] }
  putState('discordAway', account, next, now)
  return next
}

export function removeAwayRoom(account: string, target: AwayRoomTarget, now: number = Date.now()): { state: AwayState; removed: number } {
  const state = awayOf(account)
  const rooms = state.rooms.filter((r) => !(r.serverId === target.serverId && (!target.channelId || r.channelId === target.channelId)))
  const next: AwayState = { ...state, rooms }
  putState('discordAway', account, next, now)
  return { state: next, removed: state.rooms.length - rooms.length }
}

export function awayCovers(state: AwayState, serverId: string, channelId: string): boolean {
  return state.on !== null && state.rooms.some((r) => r.serverId === serverId && (!r.channelId || r.channelId === channelId))
}

export function awayRoomName(room: AwayRoomTarget): string {
  return room.channel ? `${room.server} #${room.channel}` : `${room.server} (every channel)`
}

export function awayLines(account: string, state: AwayState = awayOf(account)): string[] {
  const head = state.on ? `log discord away: ${account} is away since ${state.on.at}, asked by ${state.on.by}` : `log discord away: ${account} is not away`
  if (!state.rooms.length) return [head, '  no rooms listed: log discord away add --account <a> --server <name> [--channel <name>] --by <who>']
  return [head, `  ${state.rooms.length} room(s):`, ...state.rooms.map((r) => `    ${awayRoomName(r)}`)]
}

const ASKS = /\?|^(how|what|why|where|which|who|can|could|does|do|is|are|any|anyone|anybody|should|need|looking for|help)\b/i
const TAG = /<@!?(\d{15,22})>/g

function heardOf(m: ChannelMessage, now: number): AwayHeard {
  const at = String(m.at ?? '')
  const asked = Date.parse(at)
  return { id: String(m.id ?? ''), from: String(m.from ?? 'someone'), fromId: String(m.fromId ?? ''), text: String(m.text ?? ''), at, ageMinutes: Number.isFinite(asked) ? Math.max(0, Math.round((now - asked) / 60000)) : 0 }
}

export function awayLookOf(messages: readonly ChannelMessage[], now: Date = new Date()): AwayLook {
  const said = messages.filter((m) => String(m.text ?? '').trim() && !m.bot && m.id)
  const at = (m: ChannelMessage) => String(m.at ?? '')
  const mine = said.filter((m) => m.fromMe)
  const myIds = new Set(mine.map((m) => String(m.id)))
  const myLast = messages.filter((m) => m.fromMe && m.id).map(at).sort().pop() ?? ''
  const asks = (m: ChannelMessage) => !m.fromMe && !!m.fromId && !m.replyTo && ASKS.test(String(m.text ?? '').trim())
  const idsOf = (fromId: string) => new Set(said.filter((m) => m.fromId === fromId).map((m) => String(m.id)))
  const idsOfAsk = (m: ChannelMessage) => {
    const next = said.find((o) => o.fromId === m.fromId && at(o) > at(m) && asks(o))
    return new Set(said.filter((o) => o.fromId === m.fromId && at(o) >= at(m) && (!next || at(o) < at(next))).map((o) => String(o.id)))
  }
  const toYou = said.filter((m) => !m.fromMe && m.replyTo && myIds.has(String(m.replyTo)) && at(m) > myLast).map((m) => heardOf(m, now.getTime()))
  const cutoff = now.getTime() - AWAY_OPEN_HOURS * 3600000
  const openings: AwayOpening[] = []
  for (const m of said) {
    if (m.fromMe || !m.fromId || m.replyTo) continue
    const text = String(m.text ?? '').trim()
    if (!ASKS.test(text) || [...text.matchAll(TAG)].length) continue
    const asked = Date.parse(at(m))
    if (!Number.isFinite(asked) || asked < cutoff) continue
    const theirs = idsOfAsk(m)
    const everything = idsOf(String(m.fromId))
    const later = said.filter((o) => at(o) > at(m))
    if (later.some((o) => o.fromMe && ((o.replyTo && theirs.has(String(o.replyTo))) || String(o.text ?? '').includes(`<@${m.fromId}>`)))) continue
    const answers = later.filter((o) => !o.fromMe && o.fromId !== m.fromId && ((o.replyTo && theirs.has(String(o.replyTo))) || String(o.text ?? '').includes(`<@${m.fromId}>`))).map((o) => ({ from: String(o.from ?? 'someone'), text: String(o.text ?? '') }))
    const talkedBefore = mine.some((o) => (o.replyTo && everything.has(String(o.replyTo))) || String(o.text ?? '').includes(`<@${m.fromId}>`))
    openings.push({ ...heardOf(m, now.getTime()), answers, talkedBefore })
  }
  return { toYou, openings }
}
