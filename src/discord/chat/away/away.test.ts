import { describe, expect, test } from 'bun:test'
import { awayCovers, awayLines, awayRoomName } from './client'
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
