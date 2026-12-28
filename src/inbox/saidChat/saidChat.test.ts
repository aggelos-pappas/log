import { describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { migrate } from '../../storage/schema/client'
import { chatKindOf, chatOfSaid, severalChatsLine } from './index'

const ACCOUNT = 'accountOne'

function held(chats: { id: string; kind: string; name?: string; people: string[] }[]): Database {
  const on = new Database(':memory:')
  migrate(on)
  let n = 0
  for (const c of chats) {
    const chatId = `instagram:${ACCOUNT}:${c.id}`
    on.prepare('INSERT INTO chats (chatId, platform, account, conversationId, kind, name) VALUES (?, ?, ?, ?, ?, ?)').run(chatId, 'instagram', ACCOUNT, c.id, c.kind, c.name ?? null)
    for (const who of c.people) {
      n += 1
      on.prepare("INSERT INTO messages (messageKey, chatId, senderPlatform, senderUserId, senderLabel, fromOwner, sentAt, sentAtMs, text, source, receivedAt) VALUES (?, ?, 'instagram', ?, ?, 0, ?, ?, 'yo', 'live', ?)").run(`k${n}`, chatId, `u-${who}`, who, '2026-12-27T10:00:00Z', n, '2026-12-27T10:00:00Z')
    }
  }
  return on
}

describe('the chat a name, a handle or an id means', () => {
  const on = held([
    { id: '11', kind: 'dm', name: 'Robin', people: ['robinmade'] },
    { id: '22', kind: 'group', name: 'the lads', people: ['robinmade', 'otherone'] },
    { id: '33', kind: 'dm', name: 'Sam', people: ['samone'] },
    { id: '44', kind: 'dm', name: 'Sam', people: ['samtwo'] },
  ])

  test('a handle is the one-to-one chat, not a group they are both in', () => {
    expect(chatOfSaid('instagram', ACCOUNT, '@RobinMade', on)).toEqual({ found: 'one', chat: { conversationId: '11', kind: 'dm', title: 'Robin', handle: 'robinmade' } })
  })

  test('an id and a name both find the same chat', () => {
    for (const said of ['11', 'robin']) expect(chatOfSaid('instagram', ACCOUNT, said, on)).toMatchObject({ found: 'one', chat: { conversationId: '11' } })
    expect(chatOfSaid('instagram', ACCOUNT, 'the lads', on)).toMatchObject({ found: 'one', chat: { conversationId: '22', kind: 'group', handle: null } })
  })

  test('a name two chats share lists both with their ids, and someone only in a group is not found', () => {
    const both = chatOfSaid('instagram', ACCOUNT, 'Sam', on)
    expect(both.found).toBe('several')
    if (both.found === 'several') expect(severalChatsLine('Sam', both.chats)).toContain('44  Sam (@samtwo), dm')
    expect(chatOfSaid('instagram', ACCOUNT, 'otherone', on)).toEqual({ found: 'none' })
  })

  test('the kind of a chat given by its id', () => {
    expect([chatKindOf('instagram', ACCOUNT, '11', on), chatKindOf('instagram', ACCOUNT, '22', on), chatKindOf('instagram', ACCOUNT, '99', on)]).toEqual(['dm', 'group', null])
  })
})
