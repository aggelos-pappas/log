export type SentKind = 'image' | 'video' | 'media'

export interface LiveMessage {
  messageKey: string
  platform: string
  account: string
  chat: string
  id: string
  n: number
}

export interface FetchedPicture {
  chat: string
  id: string
  n?: number
  pictureData?: string
}

export type LivePlatform = 'telegram' | 'discord' | 'instagram' | 'twitter'

export interface MessageAsk {
  chat: string
  id: string
  n?: number
  user?: string
}

export interface FetchedContent {
  chat: string
  id: string
  content?: unknown
}

export interface FetchedFace {
  userId: string
  pictureUrl?: string
  pictureData?: string
}

export interface EngineSaid {
  ok: boolean
  code?: string
  detail?: string
  pictures?: FetchedPicture[]
  contents?: FetchedContent[]
  faces?: FetchedFace[]
  missed?: string[]
}

export interface EngineAnswer {
  answer: EngineSaid | null
  restMs: number
}

export interface FetchAnswer {
  pictures: FetchedPicture[]
  contents: FetchedContent[]
  restMs: number
}

export interface PlatformPictures {
  pictures: FetchedPicture[]
  contents: FetchedContent[]
  answer: { ok: boolean; code?: string; detail?: string } | null
}

export type PictureFetcher = (account: string, messages: readonly LiveMessage[]) => Promise<FetchAnswer>
