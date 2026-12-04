import { describe, expect, test } from 'bun:test'
import { awayCovers, awayLines, awayLookOf, awayRoomName } from './client'
import type { AwayState } from './types'

const ROOMS: AwayState['rooms'] = [
  { serverId: '1', server: 'Builders', channelId: '10', channel: 'help', by: 'owner', at: '2026-12-04T10:00:00.000Z' },
  { serverId: '2', server: 'Makers', by: 'owner', at: '2026-12-04T10:00:00.000Z' },
]
const ON: AwayState = { on: { by: 'owner', at: '2026-12-04T10:00:00.000Z' }, rooms: ROOMS }
const OFF: AwayState = { on: null, rooms: ROOMS }

describe('the rooms an away account may answer in', () => {
  test('a listed channel is covered only while away is on', () => {
    expect(awayCovers(ON, '1', '10')).toBe(true)
    expect(awayCovers(OFF, '1', '10')).toBe(false)
  })

  test('another channel of a server listed by one channel is not covered', () => {
    expect(awayCovers(ON, '1', '11')).toBe(false)
  })

  test('a server listed with no channel covers every channel in it', () => {
    expect(awayCovers(ON, '2', '99')).toBe(true)
    expect(awayCovers(ON, '3', '99')).toBe(false)
  })

  test('rooms are shown by name', () => {
    expect(awayRoomName(ROOMS[0])).toBe('Builders #help')
    expect(awayRoomName(ROOMS[1])).toBe('Makers (every channel)')
    expect(awayLines('acct', ON).join('\n')).toContain('Builders #help')
    expect(awayLines('acct', OFF)[0]).toContain('is not away')
  })
})

describe('a look through a room', () => {
  const NOW = new Date('2026-12-04T12:00:00Z')
  const ROOM = [
    { id: '1', at: '2026-12-04T11:00:00+00:00', from: 'asker', fromId: '111111111111111111', text: 'how do you deploy this?' },
    { id: '2', at: '2026-12-04T11:01:00+00:00', from: 'helper', fromId: '222222222222222222', replyTo: '1', text: 'with docker' },
    { id: '3', at: '2026-12-04T11:05:00+00:00', from: 'chatter', fromId: '333333333333333333', text: 'gm all' },
    { id: '4', at: '2026-12-04T11:10:00+00:00', from: 'me', fromId: '999999999999999999', fromMe: true, text: 'what are you building' },
    { id: '5', at: '2026-12-04T11:12:00+00:00', from: 'friend', fromId: '444444444444444444', replyTo: '4', text: 'a scraper' },
    { id: '6', at: '2026-12-04T11:20:00+00:00', from: 'second', fromId: '555555555555555555', text: 'anyone know a cheap proxy' },
    { id: '7', at: '2026-12-04T02:00:00+00:00', from: 'old', fromId: '666666666666666666', text: 'is this still maintained?' },
  ]

  test('a reply to the owner after his last message is for him', () => {
    expect(awayLookOf(ROOM, NOW).toYou.map((m) => m.id)).toEqual(['5'])
  })

  test('questions inside the window are open, with what others answered', () => {
    const open = awayLookOf(ROOM, NOW).openings
    expect(open.map((m) => m.id)).toEqual(['1', '6'])
    expect(open[0].answers).toEqual([{ from: 'helper', text: 'with docker' }])
    expect(open[1].answers).toEqual([])
    expect(open[1].ageMinutes).toBe(40)
  })

  test('an answer to their second question leaves their first one open', () => {
    const two = [
      { id: '1', at: '2026-12-04T11:00:00+00:00', from: 'asker', fromId: '111111111111111111', text: 'how do you deploy this?' },
      { id: '2', at: '2026-12-04T11:10:00+00:00', from: 'asker', fromId: '111111111111111111', text: 'which host is cheapest?' },
      { id: '3', at: '2026-12-04T11:12:00+00:00', from: 'me', fromId: '999999999999999999', fromMe: true, replyTo: '2', text: 'a small vps' },
    ]
    expect(awayLookOf(two, NOW).openings.map((m) => m.id)).toEqual(['1'])
  })

  test('a reply that came before the owner sent a picture is not new', () => {
    const pic = [...ROOM, { id: '9', at: '2026-12-04T11:40:00+00:00', from: 'me', fromId: '999999999999999999', fromMe: true, text: '' }]
    expect(awayLookOf(pic, NOW).toYou).toEqual([])
  })

  test('a question the owner already answered is not open', () => {
    const answered = [...ROOM, { id: '8', at: '2026-12-04T11:30:00+00:00', from: 'me', fromId: '999999999999999999', fromMe: true, replyTo: '6', text: 'try a static one' }]
    expect(awayLookOf(answered, NOW).openings.map((m) => m.id)).toEqual(['1'])
  })
})
