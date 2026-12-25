export interface StoredXchatMessage {
  content?: unknown
  event_id?: string | number
  sender_id?: string | number
  time_ms?: number | null
  text?: string | null
}

export type StoredXchat = {
  userId?: string
  xchat?: Record<string, { handles?: Record<string, string>; messages?: StoredXchatMessage[] }>
}

export interface Surfaced {
  added: number
  repaired: number
}

export const SURFACE_DAYS = 30

export const WAKES_AGENT_MS = 24 * 3_600_000

export const TWIN_MS = 120_000

export const PLACEHOLDER = /^\((could not open|encrypted X Chat message)/
export const LOST_LINK = /^\(a card\)$/
