import { randomUUID } from 'node:crypto'
import { existsSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { createAccountStore } from '../../accounts/store/index'
import { twitterStateRoot } from '../../directApi/engine/index'
import { findTwitterAccount, runTwitterEngineLive, twitterGate } from '../../twitter/account/session/index'
import { previewOf } from '../describer/helpers/ffmpeg'
import { xchatMediaPath, xchatStoredMedia } from '../voiceNotes/helpers/notes'
import type { FetchedContent, FetchedPicture, LiveMessage, PlatformPictures } from './types'

const drawn = new Set(['image', 'gif', 'video'])
const side = 800
const mostBytes = 64 * 1024 * 1024

function stillOf(bytes: Uint8Array): Uint8Array | null {
  const path = join(tmpdir(), `logPicture${randomUUID()}`)
  try {
    writeFileSync(path, bytes, { mode: 0o600 })
    return previewOf(path)
  } finally {
    rmSync(path, { force: true })
  }
}

async function small(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await sharp(bytes).rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer())
  } catch {
    return stillOf(bytes)
  }
}

const pictureOf = ({ chat, id, n }: LiveMessage, bytes: Uint8Array | null): FetchedPicture => ({ chat, id, n, ...(bytes ? { pictureData: Buffer.from(bytes).toString('base64') } : {}) })

async function onDisk(name: string, messages: readonly LiveMessage[]): Promise<FetchedPicture[]> {
  const root = twitterStateRoot()
  const stored = xchatStoredMedia(root, name)
  const found: FetchedPicture[] = []
  for (const message of messages) {
    const media = stored.get(message.id)?.filter((one) => drawn.has(String(one.type)))[message.n]
    const path = media?.media_hash_key ? xchatMediaPath(root, name, message.chat, media) : null
    if (!path || !existsSync(path) || statSync(path).size > mostBytes) continue
    const bytes = await small(new Uint8Array(await Bun.file(path).arrayBuffer()))
    if (bytes) found.push(pictureOf(message, bytes))
  }
  return found
}

export async function twitterPictures(name: string, messages: readonly LiveMessage[]): Promise<PlatformPictures> {
  const pictures = await onDisk(name, messages)
  const left = messages.filter((one) => !pictures.some((picture) => picture.chat === one.chat && picture.id === one.id && picture.n === one.n))
  if (!left.length) return { pictures, contents: [], answer: { ok: true } }
  const store = createAccountStore()
  const account = await findTwitterAccount(store, name)
  if (!twitterGate(account).ok) return { pictures, contents: [], answer: null }
  const chatPin = (await store.loginSecrets(account.id))?.messengerPin
  if (!chatPin) return { pictures, contents: [], answer: null }
  const { answer } = await runTwitterEngineLive(account, { action: 'pictures', chatPin: String(chatPin), messages: left.map(({ chat, id, n }) => ({ chat, id, n })) }, () => undefined)
  const said = answer as { pictures?: FetchedPicture[]; contents?: FetchedContent[] }
  for (const one of said.pictures ?? []) {
    const message = left.find((asked) => asked.chat === one.chat && asked.id === one.id && asked.n === (one.n ?? 0))
    if (message && one.pictureData) pictures.push(pictureOf(message, await small(new Uint8Array(Buffer.from(one.pictureData, 'base64')))))
  }
  return { pictures, contents: said.contents ?? [], answer }
}
