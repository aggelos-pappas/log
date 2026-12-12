import type { Database } from 'bun:sqlite'
import type { FocusReader, Picker } from '../focus/types'
import type { LiveSession } from '../sessions/types'

export const ROUTE_SCOPE = 'mentionRoute' as const

export const ROUTE_CHAT_PREFIX = 'chat:'

export const ROUTE_PICKING_MS = 60_000

export type PickMode = 'ask' | 'focus'

export const PICK_MODES: readonly PickMode[] = ['ask', 'focus']

export type RouteReason = 'focus' | 'picked' | 'only' | 'chat' | 'recent'

export interface MentionRoute {
  state: 'picking' | 'routed'
  router: string
  at: string
  target?: string
  harness?: string
  by?: RouteReason
}

export interface ChatRoute {
  target: string
  at: string
}

export interface RouteChoice {
  session: LiveSession
  by: RouteReason
}

export interface RouteDeps {
  handle: () => Database
  now: () => number
  sessions: () => LiveSession[]
  focus: FocusReader
  pick: Picker
  mode: () => PickMode
  seconds: () => number
  alive: (pid: number) => boolean
}

export interface RouteResult {
  routed: number
  picked: number
  targets: string[]
}
