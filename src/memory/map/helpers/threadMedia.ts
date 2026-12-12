import type { Database } from 'bun:sqlite'
import { readFileSync, statSync } from 'node:fs'

export interface ThreadAttachment {
  name: string
  kind: 'image' | 'audio'
  src?: string
}

const maxFile = 98304
const maxTotal = 196608

const mimeOf = (bytes: Buffer): string | null => {
  const head = bytes.subarray(0, 12)
  if (head[0] === 255 && head[1] === 216 && head[2] === 255) return 'image/jpeg'
  if (head.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png'
  if (/^GIF8[79]a/.test(head.toString('ascii'))) return 'image/gif'
  if (head.toString('ascii', 0, 4) === 'RIFF') {
    if (head.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
    if (head.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav'
  }
  if (head.toString('ascii', 0, 4) === 'OggS') return 'audio/ogg'
  if (head.toString('ascii', 0, 3) === 'ID3' || (head[0] === 255 && (head[1] & 224) === 224)) return 'audio/mpeg'
  if (head.toString('ascii', 4, 8) === 'ftyp') return 'audio/mp4'
  return null
}

export function threadMedia(handle: Database, keys: readonly string[]): Map<string, ThreadAttachment[]> {
  const out = new Map<string, ThreadAttachment[]>()
  if (!keys.length || !handle.query("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('attachments','events','media') GROUP BY type HAVING count(*)=3").get()) return out
  const scoped = keys.map(() => '?').join(',')
  const rows = handle.query(`SELECT a.messageKey AS key,a.name,a.contentType,a.path, NULL AS preview FROM attachments a WHERE a.messageKey IN (${scoped}) AND (a.contentType LIKE 'image/%' OR a.contentType LIKE 'audio/%') UNION ALL SELECT e.messageKey AS key,m.name,CASE WHEN m.kind='audio' THEN 'audio/' ELSE 'image/' END AS contentType,m.path,CASE WHEN length(m.preview)<=${maxFile} THEN m.preview END AS preview FROM media m JOIN events e ON e.eventId=m.eventId WHERE e.messageKey IN (${scoped}) AND m.kind IN ('image','meme','gif','audio') ORDER BY key`).all(...keys, ...keys) as { key: string; name: string | null; contentType: string; path: string | null; preview: Uint8Array | null }[]
  let remaining = maxTotal
  for (const row of rows.sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key))) {
    const kind = row.contentType.startsWith('audio/') ? 'audio' : 'image'
    const name = row.name ?? (kind === 'audio' ? 'Voice note' : 'Image')
    const list = out.get(row.key) ?? []
    const existing = list.find((part) => part.name === name && part.kind === kind)
    if (existing?.src || (!existing && list.length >= 8)) continue
    let bytes = row.preview ? Buffer.from(row.preview) : null
    try { if (!bytes && row.path && statSync(row.path).size <= Math.min(maxFile, remaining)) bytes = readFileSync(row.path) } catch {}
    const mime = bytes && bytes.length <= remaining ? mimeOf(bytes) : null
    const src = bytes && mime?.startsWith(`${kind}/`) ? `data:${mime};base64,${bytes.toString('base64')}` : undefined
    if (src && bytes) remaining -= bytes.length
    if (existing) { if (src) existing.src = src }
    else { list.push({ name, kind, ...(src ? { src } : {}) }); out.set(row.key, list) }
  }
  return out
}
