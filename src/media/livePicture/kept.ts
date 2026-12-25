import { readFileSync } from 'node:fs'
import type { Database } from 'bun:sqlite'
import { livePicturePath, pictureAddressOf } from './helpers'

const drawable = /\.(png|jpe?g|webp|gif|bmp)$/i
const keptRow = "SELECT m.preview FROM events e JOIN media m ON m.eventId = e.eventId WHERE e.messageKey = ? AND m.kind IN ('image', 'gif', 'video') AND m.preview IS NOT NULL ORDER BY m.id LIMIT 1"
const keptSort = "SELECT m.kind FROM events e JOIN media m ON m.eventId = e.eventId WHERE e.messageKey = ? AND m.kind IN ('image', 'gif', 'video') AND m.preview IS NOT NULL ORDER BY m.id LIMIT 1"
const keptFiles = "SELECT path FROM attachments WHERE messageKey = ? AND path IS NOT NULL AND kind IN ('image', 'gif') ORDER BY n"

const known = (handle: Database, table: string): boolean => Boolean(handle.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table))

export function keptPicture(handle: Database, messageKey: string): Uint8Array | null {
  if (known(handle, 'media') && known(handle, 'events')) {
    const row = handle.prepare(keptRow).get(messageKey) as { preview: Uint8Array } | null
    if (row) return new Uint8Array(row.preview)
  }
  if (!known(handle, 'attachments')) return null
  for (const { path } of handle.prepare(keptFiles).all(messageKey) as { path: string }[]) {
    if (!drawable.test(path)) continue
    try {
      return new Uint8Array(readFileSync(path))
    } catch {
      continue
    }
  }
  return null
}

export function keptKind(handle: Database, messageKey: string): string | null {
  if (!known(handle, 'media') || !known(handle, 'events')) return null
  return (handle.prepare(keptSort).get(messageKey) as { kind: string } | null)?.kind ?? null
}

export function picturePathOf(handle: Database, messageKey: string): string | null {
  return livePicturePath(messageKey) ?? (keptPicture(handle, messageKey) ? pictureAddressOf(messageKey) : null)
}
