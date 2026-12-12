import { describe, expect, test } from 'bun:test'
import { startPushLife } from './life'
import { pushStateOf } from '../sessions/index'
import type { LiveSession } from '../sessions/index'

describe('the push watch ends on schedule and asks to be re-armed', () => {
  test('a push with a life ends in rearming, a stop ends in stopped', async () => {
    const ended = await new Promise<string>((done) => startPushLife(20, done))
    expect(ended).toBe('rearming')
    const actor = startPushLife(null, (state) => expect(state).toBe('stopped'))
    actor.send({ type: 'stop' })
    expect(actor.getSnapshot().value).toBe('stopped')
  })

  test('a session reads as pushing, rearming, down or never', () => {
    const now = Date.parse('2026-12-11T00:00:00Z')
    const base: LiveSession = { reader: 'r', harness: 'claudeCode', pids: [], seenAt: new Date(now).toISOString() }
    const alive = (pid: number) => pid === 1
    expect(pushStateOf(null, now, alive)).toBe('never')
    expect(pushStateOf(base, now, alive)).toBe('never')
    expect(pushStateOf({ ...base, pushPid: 1, pushAt: new Date(now - 10_000).toISOString() }, now, alive)).toBe('pushing')
    expect(pushStateOf({ ...base, pushPid: 2, pushAt: new Date(now - 10_000).toISOString(), pushEndedAt: new Date(now - 5_000).toISOString() }, now, alive)).toBe('rearming')
    expect(pushStateOf({ ...base, pushPid: 2, pushAt: new Date(now - 600_000).toISOString() }, now, alive)).toBe('down')
  })
})
