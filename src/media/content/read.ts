import { CONTENT_LIMITS, CONTENT_SCHEMA } from './types'
import type { ContentField, ContentFields, ContentKind, ContentOption, ContentPart } from './types'

type Loose = Readonly<Record<string, unknown>>
type Reader = (value: unknown, deep: number) => unknown

const loose = (value: unknown): Loose | null => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : null)
const string = (most: number): Reader => (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, most) : undefined)
const line = string(CONTENT_LIMITS.line)
const words = string(CONTENT_LIMITS.text)
const count: Reader = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined)
const flag: Reader = (value) => (value === true ? true : undefined)
const address = (allowed: RegExp): Reader => (value) => (typeof value === 'string' && value.length <= CONTENT_LIMITS.url && allowed.test(value) ? value : undefined)

function optionOf(value: unknown): ContentOption[] {
  const given = loose(value)
  const text = given && (line(given.text, 0) as string | undefined)
  if (!text) return []
  const votes = count(given.votes, 0) as number | undefined
  return [{ text, ...(votes === undefined ? {} : { votes }), ...(typeof given.done === 'boolean' ? { done: given.done } : {}) }]
}

const readers: Readonly<Record<ContentField, Reader>> = {
  name: line,
  title: line,
  text: words,
  by: line,
  site: line,
  sort: line,
  change: line,
  emoji: line,
  mimeType: line,
  url: address(/^(?:https?:\/\/|\/api\/)/i),
  pictureUrl: address(/^(?:https:\/\/|\/api\/|data:image\/)/i),
  path: string(1000),
  width: count,
  height: count,
  durationMs: count,
  size: count,
  votes: count,
  round: flag,
  once: flag,
  closed: flag,
  pictured: flag,
  options: (value) => {
    const options = Array.isArray(value) ? value.slice(0, CONTENT_LIMITS.options).flatMap(optionOf) : []
    return options.length ? options : undefined
  },
  parts: (value, deep) => {
    const parts = deep < CONTENT_LIMITS.deep ? readParts(value, deep + 1) : []
    return parts.length ? parts : undefined
  },
}

const isKind = (kind: unknown): kind is ContentKind => typeof kind === 'string' && Object.hasOwn(CONTENT_SCHEMA, kind)

export function readPart(value: unknown, deep = 0): ContentPart | null {
  const given = loose(value)
  if (!given || typeof given.kind !== 'string') return null
  const kind: ContentKind = isKind(given.kind) ? given.kind : 'unknown'
  const part: Partial<Record<ContentField, ContentFields[ContentField]>> & { kind: ContentKind; n?: number } = { kind }
  for (const field of CONTENT_SCHEMA[kind] as readonly ContentField[]) {
    const read = readers[field](given[field], deep)
    if (read !== undefined) part[field] = read as ContentFields[ContentField]
  }
  if (kind === 'unknown' && !part.name && !isKind(given.kind)) part.name = given.kind.slice(0, CONTENT_LIMITS.line)
  const n = count(given.n, 0) as number | undefined
  if (n !== undefined) part.n = n
  return part as ContentPart
}

export function carried(value: unknown): { content?: ContentPart[] } {
  const content = readParts(value)
  return content.length ? { content } : {}
}

export function readParts(value: unknown, deep = 0): ContentPart[] {
  return Array.isArray(value) ? value.slice(0, CONTENT_LIMITS.parts).flatMap((one) => readPart(one, deep) ?? []) : []
}
