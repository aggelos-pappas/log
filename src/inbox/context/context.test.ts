import { expect, test } from 'bun:test'
import { storeRead } from '../catchUp/index'
import { db, immediate } from '../store/index'
import { insertEventRow, messageEditedEvent, messageKeyOf } from '../../storage/platform/index'
import { chatContextOf } from './index'

const SHUT = '(could not open: Crypto error: Decryption failed)'

test('a message X Chat opened late is read as its real text, one still shut keeps saying so', () => {
  const now = new Date('2026-12-20T15:00:00Z')
  const chat = '111:222'
  for (const [id, text] of [['1', SHUT], ['2', SHUT], ['3', 'all good']] as const) storeRead('twitter', 'lateReader', chat, 'xchat', { id, at: `2026-12-20T14:0${id}:00Z`, from: 'k6', senderId: '111', fromMe: false, text }, now, 'live')
  const key = messageKeyOf('twitter', 'lateReader', chat, '1')!
  immediate((handle) => insertEventRow(handle, messageEditedEvent({ platform: 'twitter', account: 'lateReader', conversationId: chat }, key, 'one will be hit in 2027', now.toISOString()), now))
  expect((db().prepare('SELECT text FROM messages WHERE messageKey = ?').get(key) as { text: string }).text).toBe('one will be hit in 2027')
  expect(chatContextOf('twitter', 'lateReader', { conversationId: chat }).messages.map((m) => m.text)).toEqual(['one will be hit in 2027', SHUT, 'all good'])
})
