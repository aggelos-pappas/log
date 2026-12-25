export interface ContentOption {
  text: string
  votes?: number
  done?: boolean
}

export interface ContentFields {
  name: string
  title: string
  text: string
  by: string
  site: string
  sort: string
  change: string
  emoji: string
  mimeType: string
  url: string
  pictureUrl: string
  path: string
  width: number
  height: number
  durationMs: number
  size: number
  votes: number
  round: boolean
  once: boolean
  closed: boolean
  pictured: boolean
  options: ContentOption[]
  parts: ContentPart[]
}

export type ContentField = keyof ContentFields

const file = ['name', 'mimeType', 'size', 'url', 'path'] as const
const drawn = [...file, 'text', 'pictureUrl', 'width', 'height', 'once'] as const

export const CONTENT_SCHEMA = {
  picture: drawn,
  gif: drawn,
  video: [...drawn, 'durationMs', 'round'],
  sticker: [...drawn, 'emoji'],
  voiceNote: [...file, 'durationMs', 'text'],
  audio: [...file, 'durationMs', 'title', 'by', 'text'],
  file: [...file, 'pictureUrl', 'pictured'],
  post: ['sort', 'by', 'title', 'text', 'url', 'site', 'pictureUrl', 'pictured'],
  link: ['url', 'title', 'text', 'site', 'pictureUrl', 'pictured'],
  forward: ['by', 'text', 'parts'],
  poll: ['title', 'options', 'votes', 'closed'],
  checklist: ['title', 'options'],
  place: ['sort', 'title', 'text', 'url'],
  contact: ['name'],
  call: ['sort', 'change', 'durationMs'],
  event: ['sort', 'text'],
  reaction: ['emoji'],
  payment: ['text'],
  unreadable: ['text'],
  unknown: ['name', 'text'],
} as const satisfies Readonly<Record<string, readonly ContentField[]>>

export type ContentKind = keyof typeof CONTENT_SCHEMA

type PartOf<Kind extends ContentKind> = { kind: Kind; n?: number } & Partial<Pick<ContentFields, (typeof CONTENT_SCHEMA)[Kind][number]>>

export type ContentPart = { [Kind in ContentKind]: PartOf<Kind> }[ContentKind]

export type ContentPartOf<Kind extends ContentKind> = Extract<ContentPart, { kind: Kind }>

export interface SentContent {
  key: string | null
  words: string
  parts: ContentPart[]
  thin: boolean
}

export interface StoredFile {
  kind: string
  name: string | null
  contentType: string | null
  url: string | null
  durationMs: number | null
  path: string | null
}

export interface TextRead {
  words: string
  parts: ContentPart[]
  thin: boolean
}

export const CONTENT_LIMITS = { parts: 12, options: 12, deep: 2, text: 4000, line: 300, url: 4000 } as const

export const PICTURED_KINDS: ReadonlySet<ContentKind> = new Set<ContentKind>(['picture', 'gif', 'video', 'sticker', 'file', 'post', 'link'])
export const VISUAL_KINDS: ReadonlySet<ContentKind> = new Set<ContentKind>(['picture', 'gif', 'video', 'sticker'])
export const PLAYED_KINDS: ReadonlySet<ContentKind> = new Set<ContentKind>(['voiceNote', 'audio', 'video'])

export const SOUND_PATH = '/api/sound'
export const CONTENTS_PATH = '/api/contents'
