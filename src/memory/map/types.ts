export const LOG_MAP_GROUPINGS = ['topics', 'time', 'apps', 'people'] as const
export type LogMapGrouping = (typeof LOG_MAP_GROUPINGS)[number]

export const LOG_MAP_KINDS = ['note', 'fact', 'media', 'chat'] as const
export type LogMapKind = (typeof LOG_MAP_KINDS)[number]

export const LOG_MAP_LIMITS = { items: 1200, maxItems: 3000, title: 80, preview: 140, body: 420, query: 120, regions: 60, linesBefore: 5, linesAfter: 2, line: 240, person: 80, threadLines: 80, threadLine: 1200, threadFacts: 2, threadMatches: 12, threadApps: 3, builtFacts: 20000, chatMatches: 60, chatChunks: 400 } as const

export const LOG_MAP_GROUPING_WORDS: Readonly<Record<LogMapGrouping, string>> = { topics: 'Topics', time: 'Time', apps: 'Apps', people: 'People' }

export const LOG_MAP_KIND_WORDS: Readonly<Record<LogMapKind, string>> = { note: 'Note', fact: 'Fact', media: 'Picture or file', chat: 'Chat' }

export const NOTE_TOPICS: Readonly<Record<string, string>> = { rule: 'Rules', section: 'Rules', skill: 'How-to guides', doc: 'Docs', infra: 'Setup notes', memory: 'Saved memories', pageState: 'Page notes', account: 'Account notes', note: 'Notes' }

export const FACT_TOPICS: Readonly<Record<string, string>> = { job: 'Jobs', workplace: 'Where they work', building: 'What they are building', location: 'Where they are', relationship: 'How you know them', promisedByOwner: 'You promised', promisedByThem: 'They promised', owes: 'You owe', owedToOwner: 'Owed to you', interest: 'Interests' }

export const MEDIA_TOPICS: Readonly<Record<string, string>> = { image: 'Pictures', meme: 'Memes', gif: 'Memes', video: 'Videos', audio: 'Voice notes', file: 'Files' }

export const CHAT_TOPIC = 'Talked about'

export const LOG_MAP_NO_PERSON = 'No one in particular'
export const LOG_MAP_NO_DATE = 'No date'
export const LOG_MAP_OWN_APP = 'log'
export const LOG_MAP_REST = 'Everything else'

export const LOG_MAP_FIRST_TOPICS: readonly string[] = ['Money nobody answered', 'Asked you', 'Waiting on you', 'Group talk', 'Bots and links']

export interface PersonThreadFact {
  slot: string
  title: string
  text: string
}

export interface PersonThread {
  person: string
  app: string
  platform: string
  account: string
  conversationId: string
  avatar: string | null
  lines: LogMapLine[]
  facts: PersonThreadFact[]
  total: number
  rev: string
  group?: boolean
  platforms?: string[]
  alsoOn?: string[]
}

export interface PersonThreadAsk {
  person: string
  platform?: string | null
}

export interface ChatThreadAsk {
  conversationId: string
  platform?: string | null
  account?: string | null
}

export interface LogMapLine {
  who: string | null
  mine: boolean
  text: string
  at: string | null
  avatar: string | null
  platform?: string
  messageKey?: string
  picture?: string
}

export const FACT_TITLES: Readonly<Record<string, (person: string) => string>> = {
  promisedByOwner: (person) => `You promised ${person}`,
  promisedByThem: (person) => `${person} promised you`,
  owes: (person) => `You owe ${person}`,
  owedToOwner: (person) => `${person} owes you`,
  job: (person) => `What ${person} does`,
  workplace: (person) => `Where ${person} works`,
  building: (person) => `What ${person} is building`,
  location: (person) => `Where ${person} is`,
  relationship: (person) => `How you know ${person}`,
  interest: (person) => `What ${person} is into`,
}

export const OWNER_SLOTS: ReadonlySet<string> = new Set(['promisedByOwner', 'owes'])

export const MEDIA_WORDS: Readonly<Record<string, string>> = { image: 'Picture', meme: 'Meme', gif: 'Meme', video: 'Video', audio: 'Voice note', file: 'File' }

export interface LogMapChat {
  platform: string
  account: string
  conversationId: string
}

export interface LogMapItem {
  id: string
  kind: LogMapKind
  title: string
  preview: string
  body: string
  at: string | null
  topic: string
  slot?: string
  app: string
  person: string | null
  ring: number | null
  source: string
  mine: boolean
  lines: LogMapLine[]
  avatar: string | null
  chat?: LogMapChat
  card?: LogMapCard
}

export interface LogMapCard {
  h?: number
  [field: string]: unknown
}

export interface LogMapRegion {
  id: string
  title: string
  count: number
  items: number[]
}

export interface LogMapCounts {
  notes: number
  facts: number
  media: number
  posts?: number
  people: number
  shown: number
  total: number
}

export interface LogMap {
  items: LogMapItem[]
  groups?: { title: string; summary: string; topics: string[] }[]
  counts: LogMapCounts
  query: string | null
  rev: string
  builtAt: string
}

export interface LogMapAsk {
  query?: string | null
  find?: string | null
  limit?: number | null
  from?: 'memories' | 'waiting'
}
