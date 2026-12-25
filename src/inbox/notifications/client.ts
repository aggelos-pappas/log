import type { Database } from 'bun:sqlite'
import { notificationStorePath, readNotificationStore } from '../../twitter/notification/feed/index'
import type { TwitterNotification } from '../../twitter/notification/feed/index'
import { NOTIFICATION_ACTIONS } from './types'
import type { LogNotification, NotificationAction, NotificationAsk, NotificationPerson, NotificationPlace, NotificationThing } from './types'

const DEFAULT_LIMIT = 50
const pictureHash = /^[0-9a-f]{16,128}$/
const knownActions = new Set<string>(NOTIFICATION_ACTIONS)

interface MessageRow {
  messageKey: string
  account: string
  userId: string
  label: string | null
  at: string | null
  text: string
  chatId: string
  chatKind: NotificationPlace['kind']
  chatName: string | null
  repliedKey: string | null
  repliedText: string | null
  action: string
}

export function twitterActionOf(row: Pick<TwitterNotification, 'kind' | 'message'>): NotificationAction {
  if (row.kind !== 'other') return knownActions.has(row.kind) ? (row.kind as NotificationAction) : 'other'
  const words = row.message ?? ''
  if (/\bpost(?: notifications?)? (?:from|for)\b/i.test(words)) return 'newPost'
  if (/\badded you to (?:their|a) list\b/i.test(words)) return 'addedToList'
  return 'other'
}

export function twitterGroupKey(row: TwitterNotification): string {
  if (row.tweetId) return row.key
  if (row.notificationId) return `notification:${row.notificationId}:${row.postId ?? ''}`
  return `${row.kind}:${row.postId ?? row.key}:${row.at?.slice(0, 10) ?? ''}`
}

const plainText = (text: string | null | undefined): string | null => text?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') || null

const thing = (ref: string | null | undefined, text: string | null | undefined, url: string | null | undefined, media: TwitterNotification['postMedia'] = []): NotificationThing | null =>
  ref || text ? { ref: ref ?? null, text: text || null, url: url ?? null, media: (media ?? []).map((one) => ({ type: one.type, url: one.url, width: one.width ?? null, height: one.height ?? null })) } : null

function twitterPerson(row: TwitterNotification): NotificationPerson {
  return { userId: row.userId, handle: row.handle ?? null, name: row.name ?? null, pictureUrl: row.pictureUrl ?? null, pictureHash: null, verified: row.verified ?? null, followers: row.followers ?? null, followsYou: row.followsYou ?? null }
}

export function twitterNotificationOf(rows: readonly TwitterNotification[], account: string): LogNotification {
  const first = rows[0]!
  const target = rows.find((row) => row.postMedia?.length) ?? first
  const own = first.tweetId ? thing(first.tweetId, plainText(first.text), first.tweetUrl) : null
  return {
    id: `twitter:${account}:${twitterGroupKey(first)}`,
    platform: 'twitter',
    account,
    action: twitterActionOf(first),
    at: rows.reduce<string | null>((latest, row) => (row.at && (!latest || row.at > latest) ? row.at : latest), null),
    people: rows.map(twitterPerson),
    target: thing(target.postId, plainText(target.postText), target.postUrl, target.postMedia),
    said: own,
    place: null,
    origin: { table: 'engineState', keys: rows.map((row) => row.key) },
  }
}

export function groupTwitterRows(rows: readonly TwitterNotification[], account: string): LogNotification[] {
  const groups = new Map<string, TwitterNotification[]>()
  for (const row of rows) {
    const key = twitterGroupKey(row)
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return [...groups.values()].map((group) => twitterNotificationOf(group, account))
}

function people(handle: Database, platform: string, asked: readonly { userId: string; label: string | null }[]): Map<string, NotificationPerson> {
  const find = handle.prepare("SELECT nullif(i.handle, '') AS handle, nullif(i.displayName, '') AS name, p.avatarHash, p.verified, p.followerCount FROM (SELECT ? AS platform, ? AS userId) w LEFT JOIN identities i ON i.platform = w.platform AND i.userId = w.userId LEFT JOIN identityProfiles p ON p.platform = w.platform AND p.userId = w.userId")
  const found = new Map<string, NotificationPerson>()
  for (const { userId, label } of asked) {
    if (found.has(userId)) continue
    const row = find.get(platform, userId) as { handle: string | null; name: string | null; avatarHash: string | null; verified: number | null; followerCount: number | null } | null
    found.set(userId, { userId, handle: row?.handle ?? null, name: row?.name ?? label, pictureUrl: null, pictureHash: row?.avatarHash && pictureHash.test(row.avatarHash) ? row.avatarHash : null, verified: row?.verified == null ? null : Boolean(row.verified), followers: row?.followerCount ?? null, followsYou: null })
  }
  return found
}

function twitterInteractionsOnly(handle: Database, account: string, held: ReadonlySet<string>): LogNotification[] {
  const rows = handle.prepare("SELECT interactionKey, kind, actorUserId AS userId, targetRef, targetText, text, at FROM interactions WHERE platform = 'twitter' AND account = ?").all(account) as { interactionKey: string; kind: string; userId: string; targetRef: string | null; targetText: string | null; text: string | null; at: string }[]
  const missing = rows.filter((row) => !held.has(row.interactionKey))
  const who = people(handle, 'twitter', missing.map((row) => ({ userId: row.userId, label: null })))
  return missing.map((row) => ({ id: row.interactionKey, platform: 'twitter', account, action: twitterActionOf({ kind: row.kind as TwitterNotification['kind'], message: '' }), at: row.at, people: [who.get(row.userId)!], target: thing(row.targetRef, plainText(row.targetText), null), said: row.text ? thing(null, plainText(row.text), null) : null, place: null, origin: { table: 'interactions' as const, keys: [row.interactionKey] } }))
}

function twitterFeed(handle: Database): LogNotification[] {
  const accounts = handle.prepare("SELECT account FROM engineState WHERE platform = 'twitter' AND store = 'xNotifications' UNION SELECT account FROM interactions WHERE platform = 'twitter'").all() as { account: string }[]
  return accounts.flatMap(({ account }) => {
    const rows = Object.values(readNotificationStore(notificationStorePath(account))?.rows ?? {})
    return [...groupTwitterRows(rows, account), ...twitterInteractionsOnly(handle, account, new Set(rows.map((row) => `twitter:${account}:${row.key}`)))]
  })
}

function messageNotifications(handle: Database, platform: string, wanted: ReadonlySet<NotificationAction>, limit: number): LogNotification[] {
  const actions = (['reply', 'mention', 'message'] as const).filter((action) => wanted.has(action))
  if (!actions.length) return []
  const rows = handle.prepare(`WITH mine AS (SELECT a.account, a.userId, nullif(i.handle, '') AS handle FROM accounts a LEFT JOIN identities i ON i.platform = a.platform AND i.userId = a.userId WHERE a.platform = $platform),
    incoming AS (SELECT m.messageKey, c.account, m.senderUserId AS userId, nullif(m.senderLabel, '') AS label, m.sentAt AS at, m.sentAtMs, m.text, c.chatId, c.kind AS chatKind, nullif(c.name, '') AS chatName,
      CASE WHEN o.fromOwner = 1 THEN o.messageKey END AS repliedKey, CASE WHEN o.fromOwner = 1 THEN o.text END AS repliedText,
      CASE WHEN o.fromOwner = 1 THEN 'reply'
        WHEN instr(m.text, '<@' || mine.userId || '>') > 0 OR instr(m.text, '<@!' || mine.userId || '>') > 0 OR ($platform IN ('telegram', 'instagram') AND mine.handle IS NOT NULL AND (lower(m.text) || ' ') GLOB '*@' || lower(mine.handle) || '[^a-z0-9_]*') THEN 'mention'
        WHEN c.kind = 'channel' THEN NULL ELSE 'message' END AS action
      FROM messages m JOIN chats c ON c.chatId = m.chatId LEFT JOIN messages o ON o.messageKey = m.replyToKey LEFT JOIN mine ON mine.account = c.account
      WHERE c.platform = $platform AND m.fromOwner = 0 AND m.senderUserId IS NOT mine.userId)
    SELECT messageKey, account, userId, label, at, text, chatId, chatKind, chatName, repliedKey, repliedText, action FROM incoming WHERE action IN (${actions.map((action) => `'${action}'`).join(', ')}) ORDER BY sentAtMs DESC LIMIT $limit`).all({ $platform: platform, $limit: limit } as never) as MessageRow[]
  const who = people(handle, platform, rows.map((row) => ({ userId: row.userId, label: row.label })))
  const attachments = handle.prepare('SELECT kind, url FROM attachments WHERE messageKey = ? ORDER BY n')
  return rows.map((row) => {
    const media = (attachments.all(row.messageKey) as { kind: string; url: string | null }[]).map((one) => ({ type: one.kind, url: one.url ?? '', width: null, height: null }))
    return {
      id: row.messageKey,
      platform,
      account: row.account,
      action: row.action as NotificationAction,
      at: row.at,
      people: [who.get(row.userId)!],
      target: row.repliedKey ? thing(row.repliedKey, row.repliedText, null) : null,
      said: { ref: row.messageKey, text: row.text.trim() || null, url: null, media },
      place: { chatId: row.chatId, kind: row.chatKind, name: row.chatName },
      origin: { table: 'messages' as const, keys: [row.messageKey] },
    }
  })
}

function reactionNotifications(handle: Database, platform: string): LogNotification[] {
  const rows = handle.prepare('SELECT interactionKey, account, kind, actorUserId AS userId, targetRef, targetText, text, at FROM interactions i WHERE platform = ? AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.platform = i.platform AND a.account = i.account AND a.userId = i.actorUserId)').all(platform) as { interactionKey: string; account: string; kind: string; userId: string; targetRef: string | null; targetText: string | null; text: string | null; at: string }[]
  const who = people(handle, platform, rows.map((row) => ({ userId: row.userId, label: null })))
  return rows.map((row) => ({ id: row.interactionKey, platform, account: row.account, action: knownActions.has(row.kind) ? (row.kind as NotificationAction) : 'other', at: row.at, people: [who.get(row.userId)!], target: thing(row.targetRef, row.targetText, null), said: row.text ? thing(null, row.text, null) : null, place: null, origin: { table: 'interactions' as const, keys: [row.interactionKey] } }))
}

function callNotifications(handle: Database, platform: string): LogNotification[] {
  const rows = handle.prepare("SELECT eventId, account, payload, receivedAt FROM events WHERE platform = ? AND type = 'voiceCall' AND json_extract(payload, '$.state') = 'ringing' ORDER BY seq DESC").all(platform) as { eventId: string; account: string; payload: string; receivedAt: string }[]
  const chatOf = handle.prepare('SELECT chatId, kind, name FROM chats WHERE platform = ? AND account = ? AND conversationId = ?')
  return rows.map((row) => {
    const payload = JSON.parse(row.payload) as { at?: string; chatId?: string }
    const chat = payload.chatId ? (chatOf.get(platform, row.account, payload.chatId) as NotificationPlace | null) : null
    return { id: `${platform}:${row.account}:call:${row.eventId}`, platform, account: row.account, action: 'call' as const, at: payload.at ?? row.receivedAt, people: [], target: null, said: null, place: chat, origin: { table: 'events' as const, keys: [row.eventId] } }
  })
}

export function notificationsOf(handle: Database, ask: NotificationAsk): LogNotification[] {
  const wanted = new Set<NotificationAction>(ask.actions ?? NOTIFICATION_ACTIONS)
  const limit = ask.limit ?? DEFAULT_LIMIT
  const acts = ask.platform === 'twitter' ? twitterFeed(handle) : reactionNotifications(handle, ask.platform)
  return [...acts.filter((one) => wanted.has(one.action)), ...messageNotifications(handle, ask.platform, wanted, limit), ...(wanted.has('call') ? callNotifications(handle, ask.platform) : [])]
    .sort((left, right) => (right.at ?? '').localeCompare(left.at ?? '') || left.id.localeCompare(right.id))
    .slice(0, limit)
}
