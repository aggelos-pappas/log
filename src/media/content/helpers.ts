import { livePlatforms } from '../livePicture/helpers'
import { PICTURED_KINDS, SOUND_PATH } from './types'
import type { ContentPart, StoredFile } from './types'

const rowKinds: Readonly<Record<string, ContentPart['kind']>> = { image: 'picture', gif: 'gif', video: 'video', audio: 'voiceNote', file: 'file' }

export const platformOfKey = (messageKey: string): string => messageKey.slice(0, Math.max(0, messageKey.indexOf(':')))
export const isLiveKey = (messageKey: string): boolean => livePlatforms.has(platformOfKey(messageKey))
export const soundAddressOf = (messageKey: string, n: number): string => `${SOUND_PATH}?key=${encodeURIComponent(messageKey)}&n=${n}`

export function flatParts(parts: readonly ContentPart[]): ContentPart[] {
  return parts.flatMap((part) => (part.kind === 'forward' ? [part, ...flatParts(part.parts ?? [])] : [part]))
}

export const picturedParts = (parts: readonly ContentPart[]): ContentPart[] => flatParts(parts).filter(({ kind }) => PICTURED_KINDS.has(kind))

function filled(part: ContentPart, row: StoredFile): ContentPart {
  const extra = { ...(row.name ? { name: row.name } : {}), ...(row.contentType ? { mimeType: row.contentType } : {}), ...(row.durationMs ? { durationMs: row.durationMs } : {}), ...(row.path ? { path: row.path } : {}) }
  return { ...extra, ...part } as ContentPart
}

const wears = (part: ContentPart, row: StoredFile): boolean => {
  const kind = rowKinds[row.kind] ?? 'file'
  return part.kind === kind || (part.kind === 'audio' && kind === 'voiceNote') || (part.kind === 'file' && !part.name)
}

export function withFiles(parts: readonly ContentPart[], rows: readonly StoredFile[]): ContentPart[] {
  const left = rows.filter((row) => row.contentType !== 'share')
  const take = (match: (row: StoredFile) => boolean): StoredFile | null => {
    const at = left.findIndex(match)
    return at < 0 ? null : left.splice(at, 1)[0]!
  }
  const dress = (part: ContentPart): ContentPart => {
    if (part.kind === 'forward') return part.parts ? { ...part, parts: part.parts.map(dress) } : part
    const name = 'name' in part ? part.name : undefined
    const row = (name ? take((one) => one.name === name) : null) ?? take((one) => wears(part, one) && (!name || !one.name))
    if (!row) return part
    const kind = part.kind === 'file' && !part.name ? (rowKinds[row.kind] ?? 'file') : part.kind
    return filled({ ...part, kind } as ContentPart, row)
  }
  const dressed = parts.map(dress)
  const rest = left.map((row) => filled({ kind: rowKinds[row.kind] ?? 'file', ...(row.url?.startsWith('https://') && row.kind !== 'video' && row.kind !== 'file' ? { url: row.url } : {}) } as ContentPart, row))
  const only = dressed.length === 1 ? dressed[0]! : null
  return only?.kind === 'forward' && rest.length ? [{ ...only, parts: [...rest, ...(only.parts ?? [])] }] : [...dressed.filter(({ kind }) => PICTURED_KINDS.has(kind) || kind === 'forward' || kind === 'event'), ...rest, ...dressed.filter(({ kind }) => !PICTURED_KINDS.has(kind) && kind !== 'forward' && kind !== 'event')]
}
