export const PERSON_BLOCK = 'person'
export const PEOPLE_BLOCK = 'people'
export const REACH_OUT_BLOCK = 'reachOut'
export const THREAD_BLOCK = 'thread'
export const PEOPLE_CARD_BLOCKS = [PERSON_BLOCK, PEOPLE_BLOCK, REACH_OUT_BLOCK, THREAD_BLOCK] as const

export const CARD_PLATFORMS = ['x', 'discord', 'instagram', 'slack', 'reddit', 'linkedin', 'facebook', 'gmail', 'web'] as const
export type CardPlatform = (typeof CARD_PLATFORMS)[number]

export const CARD_TONES = ['talking', 'yourTurn', 'new', 'quiet', 'unread', 'intro', 'followUp'] as const
export type CardTone = (typeof CARD_TONES)[number]

export const FACT_ICONS = ['clock', 'follow', 'ring', 'people'] as const
export type FactIcon = (typeof FACT_ICONS)[number]

export const FIELD_KINDS = ['runs', 'role', 'place', 'team', 'followers', 'closeness', 'follows', 'website'] as const
export type FieldKind = (typeof FIELD_KINDS)[number]

export const NOTE_KINDS = ['met', 'told', 'money', 'groups', 'wants', 'promised', 'common'] as const
export type NoteKind = (typeof NOTE_KINDS)[number]

export const CARD_LIMITS = {
  name: 80,
  line: 140,
  text: 400,
  quote: 600,
  people: 60,
  cards: 12,
  platforms: 8,
  facts: 6,
  fields: 10,
  groups: 8,
  items: 40,
  notes: 8,
  filters: 10,
  messages: 60,
  draftLines: 8,
  threadRead: 20,
} as const

export interface CardStatus {
  label: string
  tone: CardTone
}

export interface CardPlatformLink {
  platform: CardPlatform
  handle?: string
}

export interface CardPerson {
  name: string
  handle?: string
  photo?: string
  line?: string
  platforms?: CardPlatformLink[]
  status?: CardStatus
  when?: string
}

export interface CardAction {
  label: string
  run?: string
}

export interface CardWhy {
  title: string
  detail?: string
  action?: CardAction
}

export interface CardFact {
  icon?: FactIcon
  text: string
  status?: CardStatus
}

export interface CardField {
  kind: FieldKind
  label: string
  value: string
}

export interface CardSourced {
  text: string
  source?: string
  platform?: CardPlatform
  when?: string
}

export interface CardHistoryItem {
  who?: string
  did: string
  quote?: string
  when?: string
  platform?: CardPlatform
  mine?: boolean
  next?: boolean
  late?: boolean
  gap?: boolean
  files?: string[]
  tag?: string
}

export interface CardHistoryGroup {
  label: string
  ago?: string
  items: CardHistoryItem[]
}

export interface CardNoteItem {
  text: string
  amount?: string
  open?: boolean
  when?: string
  platform?: CardPlatform
}

export interface CardNote {
  kind: NoteKind
  title: string
  items?: CardNoteItem[]
  groups?: { name: string; color?: string }[]
}

export interface PersonBlock {
  type: typeof PERSON_BLOCK
  person: CardPerson
  why?: CardWhy
  gap?: string
  facts?: CardFact[]
  about?: { fields?: CardField[]; bio?: CardSourced; post?: CardSourced; note?: string }
  history?: { summary?: string; groups: CardHistoryGroup[] }
  notes?: CardNote[]
  sparse?: string
  tab?: 'about' | 'history' | 'notes'
}

export interface PeopleBlock {
  type: typeof PEOPLE_BLOCK
  title?: string
  count?: string
  filters?: { label: string; on?: boolean }[]
  people: (CardPerson & { run?: string })[]
}

export interface ReachOutCard {
  name: string
  photo?: string
  says: string
  meta?: string
  platform?: CardPlatform
  tag?: CardStatus
  action?: CardAction
}

export interface ReachOutBlock {
  type: typeof REACH_OUT_BLOCK
  title?: string
  cards: ReachOutCard[]
}

export interface ThreadMessage {
  mine?: boolean
  who?: string
  text: string
  when?: string
  day?: string
  files?: string[]
}

export interface ThreadFrom {
  platform: CardPlatform
  account: string
  with: string
  limit?: number
}

export interface ThreadDraft {
  lines: string[]
  label?: string
  score?: string
  pass?: boolean
  actions?: CardAction[]
}

export interface ThreadBlock {
  type: typeof THREAD_BLOCK
  person: CardPerson
  from?: ThreadFrom
  messages: ThreadMessage[]
  draft?: ThreadDraft
  note?: string
}

export type PeopleCardBlock = PersonBlock | PeopleBlock | ReachOutBlock | ThreadBlock
