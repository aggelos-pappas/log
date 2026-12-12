export type OwedTier = 'asked' | 'waiting' | 'chatter' | 'noise'

export const OWED_RANK: Record<OwedTier, number> = { asked: 0, waiting: 1, chatter: 2, noise: 3 }

export const OWED_LABEL: Record<OwedTier, string> = { asked: 'asked you', waiting: 'waiting on you', chatter: 'group talk', noise: 'bot or link' }

export const OWED_NAME_MIN = 3

export const OWED_RECENT_MS = 14 * 24 * 60 * 60_000

export interface Owed {
  tier: OwedTier
  why: string
  said: string
  who: string | null
  at: string
}

export interface OwnerNames {
  handles: readonly string[]
  names: readonly string[]
  ids: readonly string[]
}

export interface OwedMessage {
  fromOwner: boolean
  text: string
  at: string
  senderLabel: string | null
  bot: boolean
}
