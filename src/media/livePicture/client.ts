import { readFileSync } from 'node:fs'
import { defaultDbPath, openDatabase } from '../../storage/schema/client'
import { picturePlace, rememberContent } from '../content/client'
import { askEngine, failedMs, inLine, restAfter } from './engines'
import { keptPicture } from './kept'
import { twitterPictures } from './twitter'
import type { LiveMessage, LivePlatform, PictureFetcher } from './types'

interface Asked extends LiveMessage {
  at: number
  done: (bytes: Uint8Array | null) => void
}

const gatherMs = 40
const mostAtOnce = 12
const waitMs = 25_000
const keepMs = 30 * 60_000
const emptyMs = 5 * 60_000
const keepBytes = 16 * 1024 * 1024

const kept = new Map<string, { until: number; bytes: Uint8Array | null }>()
const asking = new Map<string, Promise<Uint8Array | null>>()
const gathering = new Map<string, Asked[]>()

const fetcherOf = (platform: LivePlatform): PictureFetcher => async (name, messages) => {
  const { answer, restMs } = await askEngine(platform, name, 'pictures', messages.map(({ chat, id, n }) => ({ chat, id, n })))
  return { pictures: answer?.pictures ?? [], contents: answer?.contents ?? [], restMs }
}

const fromTwitter: PictureFetcher = async (name, messages) => {
  const { pictures, contents, answer } = await twitterPictures(name, messages)
  return { pictures, contents, restMs: restAfter(`twitter ${name}`, answer) }
}

const fetchers: Readonly<Record<string, PictureFetcher>> = { telegram: fetcherOf('telegram'), discord: fetcherOf('discord'), instagram: fetcherOf('instagram'), twitter: fromTwitter }

const askKey = (messageKey: string, n: number): string => (n ? `${messageKey}#${n}` : messageKey)

function keep(asked: string, bytes: Uint8Array | null, answered: boolean): void {
  kept.delete(asked)
  kept.set(asked, { until: Date.now() + (bytes ? keepMs : answered ? emptyMs : failedMs), bytes })
  let held = [...kept.values()].reduce((sum, one) => sum + (one.bytes?.length ?? 0), 0)
  for (const [key, one] of kept) {
    if (held <= keepBytes) break
    held -= one.bytes?.length ?? 0
    kept.delete(key)
  }
}

function fetchSome(owner: string, messages: readonly Asked[]): void {
  const { platform, account } = messages[0]!
  inLine(owner, () => fetchers[platform]!(account, messages), (answer) => {
    for (const one of messages) {
      const told = answer?.contents.find((content) => content.chat === one.chat && String(content.id) === one.id)
      if (told) rememberContent(one.messageKey, told.content)
      const data = answer?.pictures.find((picture) => picture.chat === one.chat && String(picture.id) === one.id && (picture.n ?? 0) === one.n)?.pictureData
      const bytes = data ? new Uint8Array(Buffer.from(data, 'base64')) : null
      keep(askKey(one.messageKey, one.at), bytes, answer?.restMs === 0)
      one.done(bytes)
    }
  })
}

function send(owner: string): void {
  const waiting = gathering.get(owner) ?? []
  gathering.delete(owner)
  for (const chat of new Set(waiting.map((one) => one.chat))) {
    const inChat = waiting.filter((one) => one.chat === chat)
    while (inChat.length) fetchSome(owner, inChat.splice(0, mostAtOnce))
  }
}

function messageOf(messageKey: string): Omit<LiveMessage, 'n'> | null {
  return openDatabase(defaultDbPath())
    .prepare('SELECT m.messageKey, c.platform, c.account, c.conversationId AS chat, m.platformMessageId AS id FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.messageKey = ? AND m.platformMessageId IS NOT NULL')
    .get(messageKey) as Omit<LiveMessage, 'n'> | null
}

const soon = (asked: Promise<Uint8Array | null>): Promise<Uint8Array | null> => Promise.race([asked, Bun.sleep(waitMs).then(() => null)])

function asked(messageKey: string, n: number): Promise<Uint8Array | null> {
  const key = askKey(messageKey, n)
  const known = asking.get(key)
  if (known) return soon(known)
  const message = messageOf(messageKey)
  if (!message || !fetchers[message.platform]) return Promise.resolve(null)
  const owner = `${message.platform}:${message.account}`
  const turn = message.platform === 'twitter' ? picturePlace(openDatabase(defaultDbPath()), messageKey, n).visual : n
  const answer = new Promise<Uint8Array | null>((resolve) => {
    if (!gathering.has(owner)) {
      gathering.set(owner, [])
      setTimeout(() => send(owner), gatherMs)
    }
    gathering.get(owner)!.push({ ...message, n: turn, at: n, done: resolve })
  }).finally(() => asking.delete(key))
  asking.set(key, answer)
  return soon(answer)
}

const heldNow = (key: string) => {
  const held = kept.get(key)
  return held && held.until > Date.now() ? held : null
}

function onDisk(messageKey: string, n: number): Uint8Array | null {
  const handle = openDatabase(defaultDbPath())
  if (!n) return keptPicture(handle, messageKey)
  const { path } = picturePlace(handle, messageKey, n)
  try {
    return path ? new Uint8Array(readFileSync(path)) : null
  } catch {
    return null
  }
}

export function livePicture(messageKey: string, n = 0): Promise<Uint8Array | null> {
  const held = heldNow(askKey(messageKey, n))
  if (held) return Promise.resolve(held.bytes)
  const stored = onDisk(messageKey, n)
  return stored ? Promise.resolve(stored) : asked(messageKey, n)
}

export async function liveContent(messageKey: string): Promise<void> {
  if (!heldNow(messageKey)) await asked(messageKey, 0)
}
