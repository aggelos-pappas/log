import type { Database } from 'bun:sqlite'
import { OWNER_HANDOVER_GAP_MS, OWNER_HANDOVER_POLL_MS, OWNER_HANDOVER_WAIT_MS, OWNER_READ_MS } from '../types'
import type { OwnerReply, OwnerRow } from '../types'
import { ownerAlive, ownerRowOf } from './fence'

export function handingOver(row: OwnerRow | null, now: number = Date.now()): boolean {
  if (!row) return false
  if (row.status === 'starting' || row.status === 'building') return ownerAlive(row, now)
  return row.status === 'stopped' && now - Date.parse(row.heartbeat) < OWNER_HANDOVER_GAP_MS
}

export async function ownerRequest<T>(handle: Database, route: string, body: unknown = {}, timeoutMs: number = OWNER_READ_MS, now: number = Date.now(), waitMs: number = OWNER_HANDOVER_WAIT_MS): Promise<OwnerReply<T> | null> {
  let row = ownerRowOf(handle)
  const until = Date.now() + waitMs
  while (handingOver(row, Date.now()) && Date.now() < until) {
    await Bun.sleep(OWNER_HANDOVER_POLL_MS)
    row = ownerRowOf(handle)
  }
  if (!ownerAlive(row, now) && !ownerAlive(row)) return null
  if (row.status !== 'streaming' || !row.port || !row.token) return null
  try {
    const answer = await fetch(`http://127.0.0.1:${row.port}/${route}`, { method: 'POST', headers: { authorization: `Bearer ${row.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) })
    if (answer.status === 401 || answer.status === 404) return null
    return (await answer.json()) as OwnerReply<T>
  } catch {
    return null
  }
}
