export interface FeedEvent {
  type: string
  chat?: string
  id?: string
  at?: string | null
  from?: string
  fromId?: string
  fromMe?: boolean
  text?: string
  title?: string | null
  attachments?: { name: string; type?: string }[]
  content?: unknown
  bot?: boolean
  quiet?: boolean
  own?: string
  ownName?: string | null
  position?: number
}

export type FeedStored = 'pushed' | 'kept' | 'own' | 'skipped'
