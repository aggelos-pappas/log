import { getState, putState } from '../../../storage/state/index'
import type { AwayRoom, AwayRoomTarget, AwayState } from './types'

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
