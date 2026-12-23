export interface StoredEvent {
  seq: number
  eventId: string
  platform: string
  account: string
  conversationId: string
  type: string
  known: number
  withWho: string
  text: string
  box: string
  payload: string
  sourceAt: string
  receivedAt: string
  appendedAt: string
  ownerPid: number
  source: string
}

export interface OwnerRow {
  platform: string
  account: string
  pid: number
  hostname: string
  startedAt: string
  heartbeat: string
  status: string
  port: number
  token: string
  subscribers: number
  generation: number
}

export interface ClaimRow {
  chatKey: string
  platform: string
  account: string
  conversationId: string
  parties: string
  withWho: string | null
  eventId: string | null
  holder: number
  generation: number
  claimedAt: string
  expiresAt: string
}

export type Stage = 'received' | 'appended' | 'named' | 'relayed' | 'shown' | 'claimed' | 'actionStart' | 'confirmed' | 'indexed'

export const STAGES: readonly Stage[] = ['received', 'appended', 'named', 'relayed', 'shown', 'claimed', 'actionStart', 'confirmed', 'indexed']

export const KNOWN_TYPES: Record<string, readonly string[]> = {
  twitter: ['message', 'ownMessage', 'watching', 'socket', 'badge', 'notification', 'pollRefused', 'pollRestarted', 'notificationsRefused', 'unopened', 'ownActivity', 'ownActivityRefused'],
  discord: ['message', 'ownMessage', 'watching', 'open', 'closed'],
  slack: ['message', 'ownMessage', 'watching', 'hello', 'reconnect_url'],
  instagram: ['message', 'ownMessage', 'watching', 'socket'],
  telegram: ['message', 'ownMessage', 'watching', 'open', 'closed'],
  gmail: ['message', 'ownMessage', 'watching', 'open', 'closed'],
}

export const INTERNAL_TYPES: readonly string[] = ['relayJoined', 'voiceRoom', 'voiceHeard', 'voiceSaid', 'voiceCall']

export type GapStatus = 'open' | 'catchingUp' | 'closed' | 'refused'

export interface GapRow {
  id: number
  platform: string
  account: string
  fromAt: string
  toAt: string | null
  reason: string
  status: GapStatus
  detail: string | null
  appended: number
  openedAt: string
  closedAt: string | null
  drops: number
}
