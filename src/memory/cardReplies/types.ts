export const CARD_REPLIES_SCOPE = 'cardReplies' as const

export const CARD_REPLIES_LIMITS = { options: 4, words: 400, chats: 12, asked: 40, id: 200, last: 200, mark: 12 } as const

export const CARD_REPLIES_KEEP_MS = 7 * 24 * 60 * 60_000

export interface CardReplies {
  chat: string
  after: string
  options: string[]
}

export interface SavedReplies {
  options: string[]
  newest: string | null
}

export interface NewestMessage {
  messageKey: string
  mark: string
  at: string | null
}

export interface ChatToAnswer {
  chat: string
  after: string
  title: string
  platform: string
  last: string
}

export interface RepliesSaved {
  shown: string[]
  moved: string[]
  unknown: string[]
}
