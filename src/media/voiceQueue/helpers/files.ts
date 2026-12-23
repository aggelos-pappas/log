import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { platformStateRoot, twitterStateRoot } from '../../../directApi/engine/index'
import { db } from '../../../inbox/store/index'
import { keptAudioPath, xchatMediaPath, xchatStoredMedia } from '../../voiceNotes/helpers/notes'
import type { XchatMedia } from '../../voiceNotes/types'
import type { QueuedNote } from '../types'

const X_STATE_FRESH_MS = 30_000

type Locator = (note: QueuedNote) => string | null

const present = (path: string | null | undefined): string | null => (path && existsSync(path) ? path : null)

function recordedPath(note: QueuedNote): string | null {
  const row = db().prepare('SELECT path FROM attachments WHERE messageKey = ? AND name = ? AND path IS NOT NULL').get(note.messageKey, note.name) as { path: string } | null
  return present(row?.path)
}

function xLocator(now: () => number): Locator {
  const held = new Map<string, { at: number; media: Map<string, XchatMedia[]> }>()
  return (note) => {
    const root = twitterStateRoot()
    let state = held.get(note.account)
    if (!state || now() - state.at > X_STATE_FRESH_MS) {
      state = { at: now(), media: xchatStoredMedia(root, note.account) }
      held.set(note.account, state)
    }
    const media = state.media.get(`${note.conversationId}:${note.messageId}`)?.find((m) => m.filename === note.name)
    return media?.media_hash_key ? present(xchatMediaPath(root, note.account, note.conversationId, media)) : null
  }
}

const byMessage = (platform: string): Locator => (note) => present(keptAudioPath(platformStateRoot(platform), note.account, note.conversationId, note.messageId, note.name))

const byName = (platform: string): Locator => (note) => present(join(platformStateRoot(platform), note.account, 'media', note.conversationId.replace(/[^0-9A-Za-z_-]/g, '_'), note.name.replace(/[^0-9A-Za-z._-]/g, '_')))

export function audioLocator(now: () => number = Date.now): Locator {
  const places: Readonly<Record<string, Locator>> = { twitter: xLocator(now), instagram: byName('instagram') }
  return (note) => recordedPath(note) ?? (places[note.platform] ?? byMessage(note.platform))(note)
}
