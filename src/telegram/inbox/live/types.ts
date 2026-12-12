export interface TelegramEvent {
  type: string
  chat?: string
  kind?: string
  title?: string
  id?: string
  at?: string | null
  from?: string
  fromId?: string
  fromMe?: boolean
  text?: string
  mentioned?: boolean
  replyTo?: number | null
  pts?: number | null
  date?: number | null
}

export type TelegramStored = 'pushed' | 'kept' | 'own' | 'notActive' | 'skipped'

export const STATE_SCOPE = ''

export const CHANNEL_SCOPE = 'channel:'

export const ACTIVE_DAYS = 14
