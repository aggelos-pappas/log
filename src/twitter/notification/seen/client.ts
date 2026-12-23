import type { Database } from 'bun:sqlite'
import { db } from '../../../inbox/store/index'
import { insertEventRow, notificationSeenEvent } from '../../../storage/platform/index'
import type { EngagerKind, NotificationStore, TwitterNotification } from '../feed/types'
import { SEEN_BATCH } from './types'
import type { SeenKept } from './types'

export function seenAtOf(store: NotificationStore, row: TwitterNotification, now: Date): string {
  if (row.at) return row.at
  const read = row.postId ? store.engagements?.[row.postId]?.[row.kind as EngagerKind]?.syncedAt : null
  return read ?? store.syncedAt ?? now.toISOString()
}

export function keepSeenNotifications(account: string, store: NotificationStore | null, handle: Database = db(), now: Date = new Date()): SeenKept {
  const kept: SeenKept = { added: 0, undated: 0 }
  if (!store) return kept
  const held = new Set((handle.prepare("SELECT interactionKey FROM interactions WHERE platform = 'twitter' AND account = ?").all(account) as { interactionKey: string }[]).map((row) => row.interactionKey))
  const own = new Set((handle.prepare("SELECT userId FROM accounts WHERE platform = 'twitter'").all() as { userId: string }[]).map((row) => row.userId))
  const missing = Object.values(store.rows).filter((row) => row.userId && !own.has(row.userId) && !held.has(`twitter:${account}:${row.key}`)).sort((a, b) => seenAtOf(store, a, now).localeCompare(seenAtOf(store, b, now)))
  if (!missing.length) return kept
  const known = handle.prepare("SELECT i.handle, i.displayName, p.followerCount, p.bio FROM (SELECT ? AS userId) w LEFT JOIN identities i ON i.platform = 'twitter' AND i.userId = w.userId LEFT JOIN identityProfiles p ON p.platform = 'twitter' AND p.userId = w.userId")
  const keep = handle.transaction((rows: readonly TwitterNotification[]) => {
    for (const row of rows) {
      const has = known.get(row.userId) as { handle: string | null; displayName: string | null; followerCount: number | null; bio: string | null }
      const payload = {
        key: row.key,
        kind: row.kind,
        at: row.at,
        userId: row.userId,
        handle: has.handle ? null : row.handle ?? null,
        name: has.displayName ? null : row.name ?? null,
        followers: has.followerCount === null ? row.followers ?? null : null,
        bio: has.bio === null ? row.bio ?? null : null,
        postId: row.postId ?? null,
        tweetId: row.tweetId ?? null,
        postText: row.postText ?? null,
        text: row.text ?? null,
        message: row.message ?? null,
      }
      if (!insertEventRow(handle, notificationSeenEvent('twitter', account, row.handle ?? '', payload, seenAtOf(store, row, now)), now)) continue
      kept.added += 1
      if (!row.at) kept.undated += 1
    }
  })
  for (let start = 0; start < missing.length; start += SEEN_BATCH) keep.immediate(missing.slice(start, start + SEEN_BATCH))
  return kept
}
