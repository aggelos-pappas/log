import type { KitCard } from '../../mcp/apps/kitCards/types'

export const CARD_ASK_SCOPE = 'cardAsk' as const

export const MAP_SEEING_SCOPE = 'mapSeeing' as const

export const CARD_ASK_LIMITS = { id: 200, words: 4000, title: 160, text: 2400, seen: 12, path: 6, line: 280, kept: 200, onCard: 12 } as const

export const CARD_ASK_KEEP_MS = 14 * 24 * 60 * 60_000

export const MAP_SEEING_MS = 10 * 60_000

export const CARD_ASK_STATES = ['waiting', 'taken', 'answered'] as const

export type CardAskState = (typeof CARD_ASK_STATES)[number]

export interface CardAbout {
  card: string
  title: string
  platform: string
  person: string | null
  chatId: string | null
  text: string
}

export interface MapSeeing {
  title: string
  path: string[]
  cards: string[]
}

export interface CardAskAnswer {
  at: string
  title: string | null
  cards: KitCard[]
}

export interface CardAsk extends CardAbout {
  id: string
  at: string
  words: string
  label: string | null
  seeing: MapSeeing | null
  state: CardAskState
  inChat: boolean
  target: string | null
  agent: string | null
  answers: CardAskAnswer[]
}

export interface CardAskInput {
  about: CardAbout
  words: string
  label?: string | null
  seeing?: MapSeeing | null
  inChat?: boolean
}

export interface CardAsksRead {
  asks: CardAsk[]
  text: string | null
}
