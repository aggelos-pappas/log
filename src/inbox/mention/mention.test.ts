import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../storage/schema/index.ts'
import { putState } from '../../storage/state/index.ts'
import { storeOwnMessageItems } from '../../twitter/ownActivity/index.ts'
import { readByHand } from '../byHand/index.ts'
import { readPending } from '../pending/index.ts'
import { batchOf } from '../push/index.ts'
import { mentionIn, mentionWords, readMentions } from './index.ts'
import type { MentionDeps } from './types.ts'

let dir = ''
let handle: Database
let clock = Date.parse('2026-12-09T10:00:00.000Z')
const iso = (ms: number) => new Date(ms).toISOString()

function chat(platform: string, conversationId: string, name: string): string {
  const chatId = `${platform}:fakeAccount:${conversationId}`
  handle.prepare("INSERT OR IGNORE INTO chats (chatId, platform, account, conversationId, kind, name) VALUES (?, ?, 'fakeAccount', ?, 'dm', ?)").run(chatId, platform, conversationId, name)
  return chatId
}

function message(chatId: string, platformMessageId: string, fromOwner: boolean, text: string, receivedMs: number, platform = 'twitter'): void {
  handle.prepare("INSERT INTO messages (messageKey, chatId, platformMessageId, senderPlatform, senderUserId, fromOwner, sentAt, text, source, receivedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'live', ?)").run(`${chatId}:${platformMessageId}`, chatId, platformMessageId, platform, fromOwner ? '1' : '2', fromOwner ? 1 : 0, iso(receivedMs), text, iso(receivedMs))
}

function logSent(platform: string, messageId: string): void {
  handle.prepare("INSERT INTO actions (platform, account, conversationId, kind, detail, at, holder) VALUES (?, 'fakeAccount', 'x', 'partSent', ?, ?, 1)").run(platform, JSON.stringify({ op: 'op', part: 0, hash: 'h', messageId }), iso(clock))
}

const chatLines = () => [
  { id: '1', conversationId: '100-200', at: iso(clock - 120_000), from: 'grace_ships', fromMe: false, text: 'here is the video' },
  { id: '2', conversationId: '100-200', at: iso(clock - 60_000), from: 'me', fromMe: true, text: 'looking' },
]

const deps: MentionDeps = { handle: () => handle, now: () => clock, words: () => ['@log'], chat: () => chatLines() }

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'mention'))
  handle = openDatabase(join(dir, 'log.db'))
})

afterAll(() => {
  handle.close()
  Bun.gc(true)
  rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
})

describe('finding the mention', () => {
  test('it matches only as its own word, and the instruction is what follows it', () => {
    expect(mentionIn('@log send it', ['@log'])?.instruction).toBe('send it')
    expect(mentionIn('hey @LOG can you do it', ['@log'])?.instruction).toBe('can you do it')
    expect(mentionIn('@logger send it', ['@log'])).toBeNull()
    expect(mentionIn('mail me at a@log.example', ['@log'])).toBeNull()
    expect(mentionIn('cc @log', ['@log'])?.instruction).toBe('')
    expect(mentionIn('<@123> hi', ['<@123>'])?.instruction).toBe('hi')
    expect(mentionIn('u/log check this', ['u/log'])?.instruction).toBe('check this')
    expect(mentionIn('nothing here', ['@log'])).toBeNull()
  })

  test('the words come from the setting, else @log', () => {
    expect(mentionWords({ LOG_MENTION: 'hey log, @log' } as NodeJS.ProcessEnv, join(dir, 'none.json'))).toEqual(['hey log', '@log'])
    expect(mentionWords({} as NodeJS.ProcessEnv, join(dir, 'none.json'))).toEqual(['@log'])
  })
})

describe('the owner’s mentions reach the reader once across platforms', () => {
  const reader = 'fakeHarness'

  test('a new reader starts from the last day of his messages, not the whole history', () => {
    const c = chat('twitter', '100-200', 'grace_ships')
    message(c, 'wayOld', true, '@log two days ago', clock - 2 * 86_400_000)
    message(c, 'm1', true, '@log old one', clock - 60_000)
    const read = readMentions(reader, deps)
    expect(read.rows.map((r) => r.messageKey)).toEqual([`${c}:m1`])
  })

  test('his mention comes back once with the instruction and the chat around it', () => {
    const c = chat('twitter', '100-200', 'grace_ships')
    message(c, 'm2', true, '@log download this video and outline the shot at 0:03', clock + 1_000)
    clock += 60_000
    const read = readMentions(reader, deps)
    expect(read.rows.map((r) => r.messageKey)).toEqual([`${c}:m2`])
    expect(read.text).toContain('THE OWNER MENTIONED LOG (1)')
    expect(read.text).toContain('download this video and outline the shot at 0:03')
    expect(read.text).toContain('the chat around it, newest last')
    expect(read.text).toContain('grace_ships: here is the video')
    expect(read.text).toContain('the owner: looking')
    expect(readMentions(reader, deps)).toEqual({ rows: [], text: null })
  })

  test("someone else's @log, and one log sent itself (including comma-joined multi-part ids), are ignored", () => {
    const c = chat('instagram', 'ig-1', 'sam')
    message(c, 'm3', false, '@log do something for me', clock + 1_000, 'instagram')
    message(c, 'm4b', true, '@log sent by the queue', clock + 2_000, 'instagram')
    logSent('instagram', 'm4a,m4b')
    clock += 60_000
    expect(readMentions(reader, deps)).toEqual({ rows: [], text: null })
  })

  test('seeing the same message again does not take it twice', () => {
    const c = chat('twitter', '100-200', 'grace_ships')
    const seq = (handle.prepare('SELECT seq FROM messages WHERE messageKey = ?').get(`${c}:m2`) as { seq: number }).seq
    putState('mentionSeen', reader, seq - 1, clock, handle)
    expect(readMentions(reader, deps)).toEqual({ rows: [], text: null })
    const rows = handle.prepare('SELECT COUNT(*) AS n FROM mentions WHERE messageKey = ?').get(`${c}:m2`) as { n: number }
    expect(rows.n).toBe(1)
  })

  test('a public X reply stored via storeOwnMessageItems triggers @log like @grok', () => {
    const added = storeOwnMessageItems(
      'fakeAccount',
      [{ kind: 'reply', id: 'tweet999', tweetId: 'parent888', userId: '42', handle: 'ada', text: '@ada @log fact check this claim', at: iso(clock + 1_000), url: 'https://x.com/me/status/tweet999' }],
      handle,
      new Date(clock + 1_000),
    )
    expect(added).toBe(1)
    clock += 60_000
    const read = readMentions(reader, deps)
    expect(read.rows).toHaveLength(1)
    expect(read.rows[0].conversationId).toBe('own:parent888')
    expect(read.rows[0].instruction).toBe('fact check this claim')
  })

  test('a mention-only pending read produces a push batch so the turn starts automatically', () => {
    const prev = process.env.LOG_INBOX_STATE
    process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), 'mentionInbox'))
    try {
      const batch = batchOf('fakeHarnessTwo', 'hermes', (r) =>
        readPending(r, {
          mention: () => ({
            rows: [{ messageKey: 'k1', platform: 'slack', account: 'a', conversationId: 'C1', who: '#general', at: iso(clock), instruction: 'summarize this thread' }],
            text: '>>> THE OWNER MENTIONED LOG (1)',
          }),
          byHand: () => null,
        }),
      )
      expect(batch).not.toBeNull()
      expect(batch?.count).toBe(1)
      expect(batch?.context).toContain('THE OWNER MENTIONED LOG (1)')
    } finally {
      if (prev === undefined) delete process.env.LOG_INBOX_STATE
      else process.env.LOG_INBOX_STATE = prev
    }
  })
})

describe('a mention is not repeated as a hand-written send', () => {
  test('byHand skips only exact captured mention keys and still moves past them', () => {
    const c = chat('discord', '999', 'linus_k')
    readByHand('fakeHandReader', { handle: () => handle, now: () => clock })
    message(c, 'h1', true, 'just talking', clock + 1_000, 'discord')
    message(c, 'h2', true, '@log start a project', clock + 2_000, 'discord')
    clock += 60_000
    const read = readByHand('fakeHandReader', { handle: () => handle, now: () => clock, skipKeys: new Set([`${c}:h2`]) })
    expect(read.sends.map((s) => s.text)).toEqual(['just talking'])
    expect(readByHand('fakeHandReader', { handle: () => handle, now: () => clock }).sends).toEqual([])
  })
})
