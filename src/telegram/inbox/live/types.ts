export interface TelegramEvent {
  type: string
  chat?: string
  kind?: string
  title?: string | null
  members?: number | null
  sizes?: Record<string, number>
  id?: string
  at?: string | null
  from?: string
  fromId?: string
  fromMe?: boolean
  text?: string
  content?: unknown
  mentioned?: boolean
  replyTo?: number | null
  pts?: number | null
  date?: number | null
  own?: string
  ownHandle?: string | null
  ownName?: string | null
}

export type TelegramStored = 'pushed' | 'kept' | 'own' | 'notActive' | 'skipped'

export const STATE_SCOPE = ''

export const CHANNEL_SCOPE = 'channel:'

export const SIZE_SCOPE = 'members:'

export const ACTIVE_DAYS = 14

export const SMALL_GROUP_MEMBERS = 50

export const SERVICE_CHAT = 'user:777000'
