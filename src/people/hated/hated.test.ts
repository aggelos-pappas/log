import { describe, expect, test } from 'bun:test'
import type { Database } from 'bun:sqlite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../storage/schema/index'
import { derivedFingerprint, rebuildDerived } from '../../storage/platform/index'
import { cardFor, linkIdentities, resolveWho } from '../index'
import { lastWordOf, channelWordsOf } from '../../inbox/lastWord/index'
import { hatePerson, hatedKeys, hatedPeople, unhatePerson, withoutHatedCards, hatedNames } from './index'
import { FRESH_DB_MS } from '../../../scripts/tests/timeouts.ts'

const NOW = Date.parse('2026-11-17T12:00:00Z')
const at = (hoursAgo: number): string => new Date(NOW - hoursAgo * 3_600_000).toISOString()
let seq = 0

function freshDb(): Database {
  return openDatabase(join(mkdtempSync(join(tmpdir(), 'hated-')), 'log.db'))
}

function identity(on: Database, platform: string, userId: string, handle: string): void {
  on.prepare('INSERT OR IGNORE INTO identities (platform, userId, handle, displayName, firstSeenAt, lastSeenAt) VALUES (?, ?, ?, NULL, ?, ?)').run(platform, userId, handle, at(500), at(1))
}

function chat(on: Database, platform: string, conversationId: string, kind = 'dm'): string {
  const chatId = `${platform}:me:${conversationId}`
  on.prepare('INSERT OR IGNORE INTO chats (chatId, platform, account, conversationId, kind, backfilledAt) VALUES (?, ?, ?, ?, ?, ?)').run(chatId, platform, 'me', conversationId, kind, at(400))
  return chatId
}

function say(on: Database, chatId: string, platform: string, userId: string, fromOwner: boolean, text: string, hoursAgo: number): void {
  seq++
  on.prepare("INSERT INTO messages (messageKey, chatId, senderPlatform, senderUserId, fromOwner, sentAt, sentAtMs, text, source, receivedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'live', ?)").run(`test:${seq}`, chatId, platform, userId, fromOwner ? 1 : 0, at(hoursAgo), NOW - hoursAgo * 3_600_000, text, at(hoursAgo))
}

function world(): Database {
  const on = freshDb()
  identity(on, 'discord', '1111111', 'nopayer')
  identity(on, 'twitter', '2222222', 'nopayerx')
  identity(on, 'discord', '3333333', 'friendly')
  const unpaid = chat(on, 'discord', 'cUnpaid')
  say(on, unpaid, 'discord', '1111111', false, 'any update on the work', 3)
  const friend = chat(on, 'discord', 'cFriend')
  say(on, friend, 'discord', '3333333', false, 'want to grab lunch', 2)
  const x = chat(on, 'twitter', 'xUnpaid')
  say(on, x, 'twitter', '2222222', false, 'did you finish it', 1)
  const room = chat(on, 'discord', 'cRoom', 'channel')
  say(on, room, 'discord', 'me', true, 'shipping today', 6)
  say(on, room, 'discord', '1111111', false, 'pay me later', 5)
  linkIdentities(on, ['discord:1111111', 'twitter:2222222'], 'owner', { name: 'Someone Unpaid' })
  return on
}

describe('the hate list', () => {
  test('a hated person leaves the waiting lists on every linked account, and comes back when taken off', () => {
    const on = world()
    expect(lastWordOf({}, on).filter((w) => w.waiting).map((w) => w.with).sort()).toEqual(['friendly', 'nopayer', 'nopayerx'])
    const who = resolveWho(on, 'discord:nopayer')
    if (!who.ok) throw new Error(who.problem)
    const added = hatePerson(on, who, 'owner', { reason: 'asked for work, never paid', now: new Date(NOW) })
    expect(added.changed.length).toBe(2)
    expect(hatedKeys(on).size).toBe(2)
    expect(lastWordOf({}, on).filter((w) => w.waiting).map((w) => w.with)).toEqual(['friendly'])
    expect(channelWordsOf({}, on)).toEqual([])
    expect(hatePerson(on, who, 'owner', { now: new Date(NOW) }).changed).toEqual([])
    const list = hatedPeople(on)
    expect(list.map((p) => [p.name, p.reason, p.identities.length])).toEqual([['Someone Unpaid', 'asked for work, never paid', 2]])
    const card = cardFor(on, 'discord:nopayer', NOW)
    if (!card.ok) throw new Error(card.problem)
    expect(card.card.hated?.reason).toBe('asked for work, never paid')
    expect(card.card.text).toContain('ON THE HATE LIST')
    unhatePerson(on, who, 'owner', new Date(NOW + 1000))
    expect(hatedPeople(on)).toEqual([])
    expect(lastWordOf({}, on).filter((w) => w.waiting).length).toBe(3)
  }, FRESH_DB_MS)

  test('the list is derived from events, so a rebuild gives the same rows', () => {
    const on = world()
    const who = resolveWho(on, 'twitter:nopayerx')
    if (!who.ok) throw new Error(who.problem)
    hatePerson(on, who, 'owner', { now: new Date(NOW) })
    const before = derivedFingerprint(on).hatedPeople
    expect(before.rows).toBe(2)
    rebuildDerived(on)
    expect(derivedFingerprint(on).hatedPeople).toEqual(before)
  }, FRESH_DB_MS)

  test('reach-out cards for a hated person are dropped and said so', () => {
    const on = world()
    const who = resolveWho(on, 'discord:nopayer')
    if (!who.ok) throw new Error(who.problem)
    hatePerson(on, who, 'owner', { now: new Date(NOW) })
    const blocks = [{ type: 'reachOut', cards: [{ name: '@nopayer', says: 'x' }, { name: 'friendly', says: 'y' }] }, { type: 'reachOut', cards: [{ name: 'Someone Unpaid', says: 'z' }] }, { type: 'text', text: 'hi' }]
    const out = withoutHatedCards(blocks, hatedNames(on))
    expect(out.blocks).toEqual([{ type: 'reachOut', cards: [{ name: 'friendly', says: 'y' }] }, { type: 'text', text: 'hi' }])
    expect(out.dropped.map((d) => d.path)).toEqual(['0.cards.0', '1.cards.0'])
  }, FRESH_DB_MS)
})
