export const MONEY_QUIET_DAYS = 3

export const MONEY_DEAL_STAGES = ['needFound', 'offered', 'callBooked'] as const

export const MONEY_THREAD_LINES = 10

export const MONEY_TOPIC = 'Money nobody answered'

export type MoneyBecause = 'said' | 'fact' | 'stage'

export interface MoneyFlag {
  platform: string
  account: string
  with: string
  conversationIds: string[]
  asked: string
  amount: string | null
  at: string
  quietDays: number
  chases: number
  because: MoneyBecause[]
  stage: string | null
}

export interface MoneyLine {
  fromOwner: boolean
  text: string
  at: string
}

export interface MoneyContext {
  facts: readonly string[]
  stage: string | null
}

export interface MoneyOptions {
  now?: number
  quietDays?: number
  platform?: string | null
  account?: string | null
}
