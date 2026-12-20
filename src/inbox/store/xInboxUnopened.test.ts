import { expect, test } from 'bun:test'

test('a person with X Chat messages that never opened is counted from the X inbox store, by id or by handle', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { xInboxUnopened } = await import('./client')
  const root = mkdtempSync(join(tmpdir(), 'xInboxUnopened-'))
  const now = new Date('2026-12-20T03:00:00Z')
  const recent = now.getTime() - 3_600_000
  const old = now.getTime() - 20 * 86_400_000
  mkdirSync(join(root, 'xUnopenedAccount'), { recursive: true })
  writeFileSync(join(root, 'xUnopenedAccount', 'inboxSync.json'), JSON.stringify({
    version: 1,
    maxSequenceId: '1',
    xchat: {
      '100:200': {
        participants: ['100'],
        handles: { '100': 'Them' },
        messages: [
          { event_id: '1', sender_id: '200', time_ms: recent, text: 'hello' },
          { event_id: '2', sender_id: '100', time_ms: recent, text: null, error: 'no matching key found' },
          { event_id: '3', sender_id: '100', time_ms: recent, text: null, error: 'invalid key or corrupted data' },
          { event_id: '4', sender_id: '100', time_ms: old, text: null, error: 'no matching key found' },
          { event_id: '5', sender_id: '100', time_ms: recent, text: null, kind: 'MarkRead' },
        ],
      },
      '300:200': { participants: ['300'], handles: { '300': 'other' }, messages: [{ event_id: '6', sender_id: '300', time_ms: recent, text: null, error: 'no key' }] },
    },
  }))
  expect(xInboxUnopened('xUnopenedAccount', { userId: '100' }, now, root)).toBe(2)
  expect(xInboxUnopened('xUnopenedAccount', { handle: '@them' }, now, root)).toBe(2)
  expect(xInboxUnopened('xUnopenedAccount', { userId: '999', handle: 'nobody' }, now, root)).toBe(0)
})

test('a read that holds unopened messages says so, and one that holds none says nothing', async () => {
  const { unopenedReadLine } = await import('../../cli/twitter/helpers/dms')
  const opened = { id: '1', conversationId: '100:200', senderId: '200', text: 'hello' }
  const closed = { id: '2', conversationId: '100:200', senderId: '100', text: '(could not open: no matching key found)', unopened: true, error: 'no matching key found' }
  expect(unopenedReadLine('acct', '@them', { ok: true, messages: [opened, closed] })).toContain('1 message with @them arrived but could NOT be opened')
  expect(unopenedReadLine('acct', '@them', { ok: true, unopened: 3, messages: [] })).toContain('3 messages')
  expect(unopenedReadLine('acct', '@them', { ok: true, messages: [opened] })).toBeNull()
})
