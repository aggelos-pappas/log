import type { Database } from 'bun:sqlite'
import { fetchAvatarBytes } from '../../inbox/profiles/avatars'
import { keepPictureBytes } from '../../inbox/store/index'
import { readBlobBytes } from '../../storage/platform/index'
import { defaultDbPath, openDatabase } from '../../storage/schema/client'
import { getState, putState } from '../../storage/state/index'
import { askEngine, inLine, report } from './engines'
import { LIVE_FACE_PATH, isLivePlatform } from './helpers'
import type { FetchedFace, LivePlatform, MessageAsk } from './types'

interface AskedFace extends MessageAsk {
  user: string
  done: (bytes: Uint8Array | null) => void
}

const gatherMs = 40
const waitMs = 25_000
const missedMs = 10 * 60_000
const noneMs = 3 * 24 * 60 * 60_000
const mostAtOnce: Readonly<Record<LivePlatform, number>> = { telegram: 12, discord: 12, instagram: 12, twitter: 6 }

const asking = new Map<string, Promise<Uint8Array | null>>()
const missedUntil = new Map<string, number>()
const gathering = new Map<string, AskedFace[]>()

const database = (): Database => openDatabase(defaultDbPath())
const keyOf = (platform: string, userId: string): string => `${platform}:${userId}`

function hasNone(platform: string, userId: string): boolean {
  const row = getState<{ until: number }>('noFace', keyOf(platform, userId))
  return row !== null && row.body.until > Date.now()
}

export function livePathOfFace(platform: string, userId: string | null): string | null {
  if (!userId || !isLivePlatform(platform) || hasNone(platform, userId)) return null
  return `${LIVE_FACE_PATH}?${new URLSearchParams({ platform, user: userId })}`
}

export function storedFace(platform: string, userId: string): Uint8Array | null {
  const row = database().prepare('SELECT avatarHash FROM identityProfiles WHERE platform = ? AND userId = ?').get(platform, userId) as { avatarHash: string | null } | null
  return row?.avatarHash ? readBlobBytes(database(), row.avatarHash) : null
}

function whereTheyWrote(platform: string, userId: string): { account: string; chat: string; id: string } | null {
  return database()
    .prepare('SELECT c.account, c.conversationId AS chat, m.platformMessageId AS id FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.senderPlatform = ? AND m.senderUserId = ? AND m.platformMessageId IS NOT NULL ORDER BY m.sentAtMs DESC LIMIT 1')
    .get(platform, userId) as { account: string; chat: string; id: string } | null
}

async function bytesOf(face: FetchedFace): Promise<Uint8Array | null> {
  if (face.pictureData) return new Uint8Array(Buffer.from(face.pictureData, 'base64'))
  return face.pictureUrl ? fetchAvatarBytes(face.pictureUrl).catch(() => null) : null
}

async function settle(platform: LivePlatform, account: string, one: AskedFace, face: FetchedFace | undefined): Promise<void> {
  const key = keyOf(platform, one.user)
  const bytes = face ? await bytesOf(face) : null
  if (bytes && (await keepPictureBytes(platform, account, one.user, bytes).catch(() => false))) return one.done(bytes)
  if (face && !face.pictureData && !face.pictureUrl) putState('noFace', key, { until: Date.now() + noneMs })
  else missedUntil.set(key, Date.now() + missedMs)
  one.done(bytes)
}

function send(platform: LivePlatform, account: string): void {
  const owner = `${platform}:${account}`
  const asked = gathering.get(owner) ?? []
  gathering.delete(owner)
  while (asked.length) {
    const some = asked.splice(0, mostAtOnce[platform])
    inLine(owner, () => askEngine(platform, account, 'faces', some.map(({ chat, id, user }) => ({ chat, id, user }))), async (said) => {
      const faces = said?.answer?.faces ?? []
      await Promise.all(some.map((one) => settle(platform, account, one, faces.find((face) => face.userId === one.user)).catch((error: unknown) => {
        report(owner, String(error))
        one.done(null)
      })))
    })
  }
}

export function liveFace(platform: string, userId: string): Promise<Uint8Array | null> {
  const stored = storedFace(platform, userId)
  if (stored || !isLivePlatform(platform)) return Promise.resolve(stored)
  const key = keyOf(platform, userId)
  if ((missedUntil.get(key) ?? 0) > Date.now() || hasNone(platform, userId)) return Promise.resolve(null)
  let asked = asking.get(key)
  if (!asked) {
    const wrote = whereTheyWrote(platform, userId)
    if (!wrote) return Promise.resolve(null)
    const owner = `${platform}:${wrote.account}`
    asked = new Promise<Uint8Array | null>((resolve) => {
      if (!gathering.has(owner)) {
        gathering.set(owner, [])
        setTimeout(() => send(platform, wrote.account), gatherMs)
      }
      gathering.get(owner)!.push({ chat: wrote.chat, id: wrote.id, user: userId, done: resolve })
    }).finally(() => asking.delete(key))
    asking.set(key, asked)
  }
  return Promise.race([asked, Bun.sleep(waitMs).then(() => null)])
}
