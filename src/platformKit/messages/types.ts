import type { ContentPart } from '../../media/content/types'

export const MESSAGES_FILE = 'messages.yaml'
export const MESSAGES_GUIDE = 'docs/platforms/messagesYaml.md'
export const READS = ['all', 'words', 'none'] as const
export const MESSAGES_KEYS = ['platform', 'reads', 'why', 'source', 'lists', 'types', 'notRead', 'notMessages', 'order'] as const
export const LIST_KEYS = ['file', 'after', 'match', 'prefix'] as const

export const ORDER_KEYS = ['from', 'source', 'steps'] as const
export const ORDER_FROM = ['recording', 'siteCode', 'openSource'] as const
export const STEP_KEYS = ['via', 'call', 'does'] as const
export const VIAS = ['page', 'request', 'connect', 'live'] as const

export type Reads = (typeof READS)[number]

export interface TypeList {
  file: string
  after?: string
  match: string
  prefix?: string
}

export interface MessageType {
  example: Record<string, unknown>
  shown: ContentPart[]
}

export interface OrderStep {
  via: (typeof VIAS)[number]
  call: string
  does: string
}

export interface CallOrder {
  from: (typeof ORDER_FROM)[number]
  source: string
  steps: OrderStep[]
}

export interface PlatformMessages {
  platform: string
  reads: Reads
  why?: string
  source?: string
  lists: TypeList[]
  types: Record<string, MessageType>
  notRead: Record<string, string>
  notMessages: Record<string, string>
  order?: CallOrder
}

export type ReadAnswer = { parts: unknown[] } | { error: string }

export interface ReaderAnswers {
  readers: string[]
  read: Record<string, Record<string, ReadAnswer>>
}
