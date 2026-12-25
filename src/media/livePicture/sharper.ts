import { join } from 'node:path'
import type { Database } from 'bun:sqlite'
import { logHome } from '../../config/logHome/index'
import { fetchAvatarBytes, sharpest } from '../../inbox/profiles/avatars'
import { keepPictureBytes } from '../../inbox/store/index'
import { readEngineStore } from '../../storage/engineStore/index'
import { readBlobBytes } from '../../storage/platform/index'
import { defaultDbPath, openDatabase } from '../../storage/schema/client'

interface XUser {
  profile_image_url_https?: string
}

interface HeldAddresses {
  readMs: number
  byUser: Map<string, string>
}

const tinyBytes = 4_000
const waitMs = 2_000
const againMs = 10 * 60_000

const heldAddresses = new Map<string, HeldAddresses>()
const asking = new Map<string, Promise<Uint8Array | null>>()
const restUntil = new Map<string, number>()

const database = (): Database => openDatabase(defaultDbPath())

function inboxAddresses(account: string): Map<string, string> {
  const held = heldAddresses.get(account)
  if (held && Date.now() - held.readMs < againMs) return held.byUser
  const file = join(process.env.LOG_TWITTER_STATE || join(logHome(), 'twitter'), account, 'inboxSync.json')
  const users = readEngineStore<{ legacy?: { users?: Record<string, XUser> } }>('xInbox', account, file, database())?.legacy?.users ?? {}
  const byUser = new Map(Object.entries(users).flatMap(([id, user]) => (user.profile_image_url_https ? [[id, user.profile_image_url_https] as const] : [])))
  heldAddresses.set(account, { readMs: Date.now(), byUser })
  return byUser
}

function addressOf(userId: string, kept: string | null): string | null {
  if (kept) return kept
  const accounts = database().prepare("SELECT account FROM accounts WHERE platform = 'twitter'").all() as { account: string }[]
  return accounts.map(({ account }) => inboxAddresses(account).get(userId)).find(Boolean) ?? null
}

async function fetchSharper(userId: string, address: string, held: Uint8Array): Promise<Uint8Array | null> {
  const bytes = await fetchAvatarBytes(address).catch(() => null)
  if (!bytes || bytes.length <= held.length) return null
  await keepPictureBytes('twitter', 'avatars', userId, bytes).catch(() => false)
  return bytes
}

export async function faceBytes(hash: string): Promise<Uint8Array | null> {
  const held = readBlobBytes(database(), hash)
  if (!held || held.length >= tinyBytes || (restUntil.get(hash) ?? 0) > Date.now()) return held
  const person = database().prepare("SELECT userId, json_extract(extra, '$.pictureUrl') AS address FROM identityProfiles WHERE platform = 'twitter' AND avatarHash = ? LIMIT 1").get(hash) as { userId: string; address: string | null } | null
  const address = person && addressOf(person.userId, person.address)
  if (!person || !address || sharpest(address) === address) return held
  let sharper = asking.get(hash)
  if (!sharper) {
    sharper = fetchSharper(person.userId, address, held)
      .then((bytes) => {
        if (!bytes) restUntil.set(hash, Date.now() + againMs)
        return bytes
      })
      .finally(() => asking.delete(hash))
    asking.set(hash, sharper)
  }
  return (await Promise.race([sharper, Bun.sleep(waitMs).then(() => null)])) ?? held
}
