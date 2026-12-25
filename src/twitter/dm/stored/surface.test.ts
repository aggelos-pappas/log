import { beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), 'logStoredXchat'))
process.env.LOG_TWITTER_STATE = join(process.env.LOG_INBOX_STATE, 'twitter')

const { surfaceStored } = await import('./index')
const { appendEvent, db, eventIdOf } = await import('../../../inbox/store/index')
const { unopenedLine } = await import('../../../cli/twitter/helpers/dms')
const { twitterCatchUp } = await import('../../../cli/twitter/helpers/chat')

const account = 'demoAccount'
const chat = '7:100'
const now = new Date('2026-12-22T12:00:00Z')
const ago = (minutes: number) => now.getTime() - minutes * 60_000
const state = (messages: Record<string, unknown>[]) => ({ userId: '100', xchat: { [chat]: { handles: { '7': 'demoFriend' }, messages } } })
const rows = () => db().prepare("SELECT platformMessageId AS id, text, source FROM messages ORDER BY sentAtMs").all() as { id: string; text: string; source: string }[]

function append(id: string, text: string, minutes: number, type: 'message' | 'ownMessage' = 'message') {
  const at = new Date(ago(minutes)).toISOString()
  const row = { platform: 'twitter', account, conversationId: chat, with: 'demoFriend', text, at, id }
  appendEvent({ platform: 'twitter', account, conversationId: chat, type, with: 'demoFriend', text, box: 'xchat', payload: row, sourceAt: at, eventId: eventIdOf(row) }, now)
}

describe('messages opened late reach the inbox (REQ-XCHAT-18)', () => {
  beforeAll(() => {
    append('1', '(could not open: no key)', 300)
    append('2', 'already here', 200)
    append('localSend', 'sent by log', 100, 'ownMessage')
  })

  const held = state([
    { event_id: '1', sender_id: '7', time_ms: ago(300), text: 'now readable' },
    { event_id: '2', sender_id: '7', time_ms: ago(200), text: 'already here' },
    { event_id: '3', sender_id: '7', time_ms: ago(150), text: 'opened late' },
    { event_id: '4', sender_id: '100', time_ms: ago(100) + 1500, text: 'sent by log' },
    { event_id: '5', sender_id: '7', time_ms: ago(90), text: null, error: 'no matching key' },
    { event_id: '6', sender_id: '7', time_ms: ago(5 * 24 * 60), text: 'five days old' },
    { event_id: '7', sender_id: '7', time_ms: ago(60 * 24 * 60), text: 'too old' },
  ])

  test('it adds what was hidden and corrects what was shown as unreadable', () => {
    expect(surfaceStored(account, now, held)).toEqual({ added: 2, repaired: 1 })
    expect(rows().map((r) => r.text)).toEqual(['five days old', 'now readable', 'already here', 'opened late', 'sent by log'])
  })

  test('only a message from the last day can wake the agent', () => {
    expect(rows().find((r) => r.id === '3')?.source).toBe('catchUp')
    expect(rows().find((r) => r.id === '6')?.source).toBe('backfill')
  })

  test('a second pass changes nothing', () => {
    expect(surfaceStored(account, now, held)).toEqual({ added: 0, repaired: 0 })
  })

  test('a refused catch-up adds nothing and says why', async () => {
    const engine = (async () => ({ answer: { ok: false, code: 'xchatLocked', detail: 'timed out' } })) as unknown as Parameters<typeof twitterCatchUp>[1]
    expect(await twitterCatchUp(account, engine, undefined, now.toISOString(), now)).toEqual({ appended: 0, refused: 'xchatLocked: timed out' })
  })
})

describe('the owner is told what is still unopened (REQ-XCHAT-17)', () => {
  const sync = { mode: 'delta' as const, newEvents: 0, legacyPages: 1, seconds: 1, maxSequenceId: '1' }
  test('nothing unopened says nothing', () => expect(unopenedLine(account, { ...sync, unopenedMessages: 0, unopenedStates: {} })).toBeNull())
  test('each state says what happens next, and a final one says why', () => {
    const line = unopenedLine(account, { ...sync, unopenedStates: { waitingForKey: 2, waitingForUnlock: 1, neverOpens: 3 }, neverOpensWhy: { keyNeverShared: 2, damaged: 1 } })!
    expect(line).toContain('2 messages waiting for a key')
    expect(line).toContain('log twitter chat pin')
    expect(line).toContain("2: X never shared its key with this account; 1: its encrypted data is damaged")
  })
})
