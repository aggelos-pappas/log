import { describe, expect, test } from 'bun:test'
import { channelHabitsOf } from './client'
import type { ChannelMessage } from './types'

const NOW = new Date('2026-12-04T10:00:00Z')

const ROOM: ChannelMessage[] = [
  { id: '100', at: '2026-12-04T09:30:00+00:00', from: 'asker', fromId: '1', text: 'how do you install an ai agent?' },
  { id: '101', at: '2026-12-04T09:31:00+00:00', from: 'helper', fromId: '2', replyTo: '100', text: 'install nodejs' },
  { id: '102', at: '2026-12-04T09:32:00+00:00', from: 'other', fromId: '3', text: 'use opencode with deepseek' },
]

describe('how a person answers in a server channel', () => {
  test('an answer of more than two lines is too long', () => {
    expect(channelHabitsOf('one\ntwo\nthree', ROOM, '100', NOW).tooLong).toBe(true)
    expect(channelHabitsOf('one\ntwo', ROOM, '100', NOW).tooLong).toBe(false)
    expect(channelHabitsOf('<@1> one\n\ntwo', ROOM, null, NOW).lines).toBe(2)
    expect(channelHabitsOf('<@111111111111111111>\none\ntwo', ROOM, null, NOW).tooLong).toBe(true)
  })

  test('an answer that says what others already told them repeats, and names who said it', () => {
    const got = channelHabitsOf('install node then opencode with deepseek', ROOM, '100', NOW)
    expect(got.repeats.map((r) => r.from)).toEqual(['helper', 'other'])
    expect(got.repeatShare).toBeGreaterThanOrEqual(0.6)
  })

  test('an answer that adds something new does not repeat', () => {
    expect(channelHabitsOf('check your path variable after the install, mine was missing npm', ROOM, '100', NOW).repeats).toEqual([])
  })

  test('what was said before they asked does not count as an answer', () => {
    const earlier: ChannelMessage[] = [{ id: '90', at: '2026-12-04T09:00:00+00:00', from: 'helper', fromId: '2', text: 'install nodejs' }, ROOM[0]]
    expect(channelHabitsOf('install nodejs', earlier, '100', NOW).repeats).toEqual([])
  })

  test('what was said to someone else does not count as an answer to them', () => {
    const room: ChannelMessage[] = [
      ROOM[0],
      { id: '200', at: '2026-12-04T09:31:00+00:00', from: 'third', fromId: '4', text: 'my service is stuck' },
      { id: '201', at: '2026-12-04T09:32:00+00:00', from: 'helper', fromId: '2', replyTo: '200', text: 'restart the service immediately' },
      { id: '202', at: '2026-12-04T09:33:00+00:00', from: 'other', fromId: '3', text: '<@444444444444444444> restart the service immediately' },
    ]
    expect(channelHabitsOf('restart the service immediately', room, '100', NOW).repeats).toEqual([])
  })

  test('the age of their message is known, and six hours or more is late', () => {
    expect(channelHabitsOf('ok', ROOM, '100', NOW).ageHours).toBe(0.5)
    expect(channelHabitsOf('ok', ROOM, '100', NOW).late).toBe(false)
    expect(channelHabitsOf('ok', ROOM, '100', new Date('2026-12-05T10:00:00Z')).late).toBe(true)
  })

  test('with no message to answer nothing repeats and the age is unknown', () => {
    const got = channelHabitsOf('hello all', ROOM, null, NOW)
    expect(got.repeats).toEqual([])
    expect(got.ageHours).toBeNull()
  })
})
