import type { Database } from 'bun:sqlite'
import type { DbMessage } from '../dbRead/types'

export const MENTION_DEFAULT = '@log'

export const MENTION_SETTLE_MS = 3_000

export const MENTION_FRESH_MS = 24 * 60 * 60_000

export const MENTION_MAX_ROWS = 200

export const MENTION_SHOWN = 8

export const MENTION_LINES = 12

export const MENTION_TEXT_CHARS = 240

export const MENTION_LINE_CHARS = 200

export type MentionState = 'waiting' | 'taken' | 'done'

export interface MentionRow {
  messageKey: string
  platform: string
  account: string
  conversationId: string
  who: string
  at: string
  instruction: string
}

export interface MentionRead {
  rows: MentionRow[]
  text: string | null
}

export interface MentionHit {
  word: string
  instruction: string
}

export interface MentionDeps {
  handle: () => Database
  now: () => number
  words: () => string[]
  chat: (platform: string, account: string, conversationId: string, limit: number) => DbMessage[]
  mayTake?: (reader: string, row: MentionRow) => boolean
}
