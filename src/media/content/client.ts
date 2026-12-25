import { readFileSync, statSync } from 'node:fs'
import { extname } from 'node:path'
import type { Database } from 'bun:sqlite'
import { pictureAddressOf } from '../livePicture/helpers'
import { keptKind } from '../livePicture/kept'
import { flatParts, isLiveKey, picturedParts, soundAddressOf, withFiles } from './helpers'
import { readParts } from './read'
import { readText } from './text'
import { PLAYED_KINDS, VISUAL_KINDS } from './types'
import type { ContentPart, SentContent, StoredFile } from './types'

const mostPlayed = 24 * 1024 * 1024
const keepMs = 30 * 60_000
const mostKept = 2_000
const drawable = /\.(png|jpe?g|webp|gif|bmp)$/i
const playable: Readonly<Record<string, string>> = { '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.aac': 'audio/aac', '.flac': 'audio/flac', '.webm': 'video/webm', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4' }
const heard = new Map<string, { until: number; parts: ContentPart[] }>()

export function rememberContent(messageKey: string, content: unknown): void {
  heard.delete(messageKey)
  heard.set(messageKey, { until: Date.now() + keepMs, parts: readParts(content) })
  if (heard.size > mostKept) heard.delete(heard.keys().next().value!)
}

function heardContent(messageKey: string): ContentPart[] | null {
  const found = heard.get(messageKey)
  return found && found.until > Date.now() ? found.parts : null
}

function sentAlong(handle: Database, messageKey: string): ContentPart[] | null {
  const rows = handle.prepare("SELECT json_extract(payload, '$.content') AS content FROM events WHERE messageKey = ? AND json_valid(payload) AND json_type(payload, '$.content') = 'array' ORDER BY seq DESC LIMIT 1").all(messageKey) as { content: string }[]
  return rows[0] ? readParts(JSON.parse(rows[0].content)) : null
}

const filesOf = (handle: Database, messageKey: string): StoredFile[] => handle.prepare('SELECT kind, name, contentType, url, durationMs, path FROM attachments WHERE messageKey = ? ORDER BY n').all(messageKey) as StoredFile[]

const transcripts = (parts: readonly ContentPart[]): string[] => flatParts(parts).flatMap((part) => (part.kind === 'voiceNote' && part.text ? [part.text] : []))

function transcribed(parts: readonly ContentPart[], said: string[]): ContentPart[] {
  return parts.map((part) => {
    if (part.kind === 'forward') return part.parts ? { ...part, parts: transcribed(part.parts, said) } : part
    const text = (part.kind === 'voiceNote' || part.kind === 'audio') && !part.text ? said.shift() : undefined
    return text ? { ...part, text } : part
  })
}

const systemLine = /^(?:> \*[^\n]*\*|\([^()\n]*\)|<@\w+(?:\|[^>\n]*)?> [^\n]*)$/

function onlyHappened(parts: readonly ContentPart[], text: string): boolean {
  const [one, ...others] = parts
  return !others.length && one?.kind === 'event' && one.sort !== 'edited' && (systemLine.test(text.trim()) || one.text === text.trim())
}

function partsOf(handle: Database, messageKey: string, text: string): { words: string; parts: ContentPart[]; thin: boolean } {
  const read = readText(text)
  const files = filesOf(handle, messageKey)
  const known = sentAlong(handle, messageKey) ?? heardContent(messageKey)
  if (known) {
    const passed = known.some((part) => part.kind === 'forward' && (part.text || part.parts))
    return { words: onlyHappened(known, text) || (passed && read.parts.some((part) => part.kind === 'forward')) ? '' : read.words, parts: withFiles(transcribed(known, transcripts(read.parts)), files), thin: false }
  }
  const parts = withFiles(read.parts, files)
  if (!parts.length && !read.words) {
    const kind = keptKind(handle, messageKey)
    return { words: '', parts: [kind ? { kind: kind === 'image' ? 'picture' : kind === 'gif' ? 'gif' : 'video' } : { kind: 'unknown' }], thin: !kind && isLiveKey(messageKey) }
  }
  return { words: read.words, parts, thin: read.thin && isLiveKey(messageKey) }
}

function addressed(part: ContentPart, messageKey: string, flat: readonly ContentPart[], pictured: readonly ContentPart[], hasPicture: boolean): ContentPart {
  if (part.kind === 'forward') return part.parts ? { ...part, parts: part.parts.map((one) => addressed(one, messageKey, flat, pictured, hasPicture)) } : part
  const { path, ...rest } = part as ContentPart & { path?: string; pictureUrl?: string; pictured?: boolean; url?: string }
  const n = pictured.indexOf(part)
  const fetched = isLiveKey(messageKey) && (VISUAL_KINDS.has(part.kind) || rest.pictured)
  const own = !rest.pictureUrl && n >= 0 && (fetched || (path && drawable.test(path)) || (VISUAL_KINDS.has(part.kind) && hasPicture))
  const shown = own ? { pictureUrl: `${pictureAddressOf(messageKey)}${n ? `&n=${n}` : ''}` } : VISUAL_KINDS.has(part.kind) && part.kind !== 'video' && !rest.pictureUrl && rest.url ? { pictureUrl: rest.url } : {}
  const played = PLAYED_KINDS.has(part.kind) && path && playable[extname(path).toLowerCase()] ? { url: soundAddressOf(messageKey, flat.indexOf(part)) } : {}
  return { ...rest, ...shown, ...played } as ContentPart
}

export function contentOf(handle: Database, messageKey: string, text: string): SentContent {
  const { words, parts, thin } = partsOf(handle, messageKey, text)
  const flat = flatParts(parts)
  const hasPicture = keptKind(handle, messageKey) !== null
  const pictured = picturedParts(parts)
  return { key: messageKey, words, parts: parts.map((part) => addressed(part, messageKey, flat, pictured, hasPicture)), thin }
}

export function contentNow(handle: Database, messageKey: string): SentContent | null {
  const row = handle.prepare('SELECT text FROM messages WHERE messageKey = ?').get(messageKey) as { text: string } | null
  return row && contentOf(handle, messageKey, row.text)
}

function storedParts(handle: Database, messageKey: string): ContentPart[] {
  const row = handle.prepare('SELECT text FROM messages WHERE messageKey = ?').get(messageKey) as { text: string } | null
  return row ? partsOf(handle, messageKey, row.text).parts : []
}

const pathOf = (part: ContentPart | undefined): string | null => (part && 'path' in part && part.path ? part.path : null)

export function picturePlace(handle: Database, messageKey: string, n: number): { path: string | null; visual: number } {
  const pictured = picturedParts(storedParts(handle, messageKey))
  const path = pathOf(pictured[n])
  return { path: path && drawable.test(path) ? path : null, visual: pictured.slice(0, n).filter(({ kind }) => VISUAL_KINDS.has(kind)).length }
}

export function soundOf(handle: Database, messageKey: string, n: number): { type: string; bytes: Uint8Array } | null {
  const path = pathOf(flatParts(storedParts(handle, messageKey))[n])
  const type = path ? playable[extname(path).toLowerCase()] : undefined
  if (!path || !type) return null
  try {
    return statSync(path).size > mostPlayed ? null : { type, bytes: new Uint8Array(readFileSync(path)) }
  } catch {
    return null
  }
}
