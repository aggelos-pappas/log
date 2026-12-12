import { expect, test } from 'bun:test'
import { handingOver } from './helpers/link'
import { OWNER_HANDOVER_GAP_MS } from './types'
import type { OwnerRow } from './types'

const NOW = Date.parse('2026-12-11T13:00:00.000Z')

function row(status: string, heartbeatAgoMs: number): OwnerRow {
  return { pid: 1, generation: 1, heartbeat: new Date(NOW - heartbeatAgoMs).toISOString(), status, port: 1, token: 't', startedAt: new Date(NOW - 60_000).toISOString(), pidStartedAt: null, staleSeenAt: null }
}

test('a fresh owner still starting or building is a handover worth waiting for', () => {
  expect(handingOver(row('starting', 500), NOW)).toBe(true)
  expect(handingOver(row('building', 500), NOW)).toBe(true)
})

test('an owner that stopped moments ago is handing over; one stopped long ago is not', () => {
  expect(handingOver(row('stopped', OWNER_HANDOVER_GAP_MS / 2), NOW)).toBe(true)
  expect(handingOver(row('stopped', OWNER_HANDOVER_GAP_MS + 1_000), NOW)).toBe(false)
})

test('a streaming owner, a dead starting one and no owner at all are not waited for', () => {
  expect(handingOver(row('streaming', 500), NOW)).toBe(false)
  expect(handingOver(row('starting', 60_000), NOW)).toBe(false)
  expect(handingOver(null, NOW)).toBe(false)
})
