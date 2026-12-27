import { join } from 'node:path'
import { queuesRoot } from '../events/index'
import { addToQueue, approveQueue, editItem, fitTimes, loadQueue, parseSpan, QUEUE_ACTIONS, targetOfItem } from '../plan/index'
import type { BuildTarget, PlanEvent, Queue, QueueAction, QueueAddition, Rng } from '../plan/index'
import { readQueueBody, waitingIncoming } from '../store/index'
import type { GivenTarget, QueueHandoff } from './types'
import { DEFAULT_MIN_GAP } from './types'

export const accountOf = (said: string) => said.trim().replace(/^@/, '')

export function accountQueuePath(account: string): string {
  return join(queuesRoot(), `${accountOf(account).toLowerCase()}.json`)
}

export function loadAccountQueue(account: string, now: Date): Queue {
  const path = accountQueuePath(account)
  if (readQueueBody(path) !== null) return loadQueue(path)
  return { created: now.toISOString(), account: accountOf(account), approval: null, items: [] }
}

export function actionOf(target: GivenTarget, fallback?: QueueAction): QueueAction {
  const said = target.action ?? fallback
  if (said === undefined) return target.tweetUrl ? 'reply' : 'dm'
  if (!QUEUE_ACTIONS.includes(said as QueueAction)) throw new Error(`action ${said} isn't one of ${QUEUE_ACTIONS.join(', ')}`)
  return said as QueueAction
}

export function windowFor(count: number, minGap: number): string {
  return `${Math.max(2, Math.ceil((count * minGap * 1.5) / 60))}m`
}

export function additionsOf(targets: readonly GivenTarget[], input: { action?: QueueAction; approvedBy: string; window?: string; minGap?: number; now: Date }): QueueAddition[] {
  if (!targets.length) throw new Error('nobody to send to: the targets are empty')
  const byAction = new Map<QueueAction, BuildTarget[]>()
  const seen = new Set<string>()
  for (const [i, target] of targets.entries()) {
    if (!target.text?.trim()) throw new Error(`target ${i + 1} has no text: every target carries its own`)
    const action = actionOf(target, input.action)
    const key = `${action}:${targetOfItem({ action, tweetUrl: target.tweetUrl, userId: target.userId })}`
    if (seen.has(key)) throw new Error(`target ${i + 1} is in the list twice: one ${action} per person, with a line break for more than one message`)
    seen.add(key)
    byAction.set(action, [...(byAction.get(action) ?? []), target])
  }
  const minGap = input.minGap ?? DEFAULT_MIN_GAP
  return [...byAction].map(([action, mine]) => ({ action, targets: mine, approvedBy: input.approvedBy, window: input.window ?? windowFor(targets.length, minGap), minGap, at: input.now.toISOString() }))
}

const open = (event: PlanEvent) => !event.done && !event.skipped

function takeOut(queue: Queue, n: number, why: string): void {
  const item = queue.items.find((i) => i.n === n)!
  item.status = 'skipped'
  item.result = why
  for (const event of (queue.randomRun?.events ?? []).filter((e) => e.n === n && open(e))) event.skipped = 'dropped'
}

export function applyHandoff(queue: Queue, handoff: QueueHandoff, rng: Rng, now: Date): PlanEvent[] {
  if ('change' in handoff) {
    const { n, text, drop, followUp } = handoff.change
    if (!drop) {
      const event = editItem(queue, n, text ?? '', handoff.approvedBy, rng, now, handoff.window, followUp === true)
      return event ? [event] : []
    }
    const item = queue.items.find((i) => i.n === n)
    if (!item) throw new Error(`#${n} isn't in this queue`)
    if (item.status !== 'pending' && item.status !== 'held') throw new Error(`#${n} is ${item.status}: only one still waiting or held can be dropped`)
    takeOut(queue, n, `dropped by ${handoff.approvedBy}`)
    queue.approval = approveQueue(queue, handoff.approvedBy, now).approval
    return []
  }
  const before = queue.items.filter((i) => i.status === 'pending' || i.status === 'held')
  const said = new Set(handoff.targets.map((t) => `${handoff.action}:${targetOfItem({ action: handoff.action, tweetUrl: t.tweetUrl, userId: t.userId === undefined ? undefined : String(t.userId) })}:${t.text?.trim()}`))
  const events = addToQueue(queue, handoff, rng, now)
  const stopped = before.filter((i) => i.status === 'pending' && said.has(`${i.action}:${targetOfItem(i)}:${i.text}`))
  const fresh = new Map(queue.items.filter((i) => events.some((e) => e.n === i.n)).map((i) => [`${i.action}:${targetOfItem(i)}`, i]))
  const replaced = before.filter((i) => fresh.has(`${i.action}:${targetOfItem(i)}`))
  for (const old of replaced) {
    const next = fresh.get(`${old.action}:${targetOfItem(old)}`)!
    if (old.sentLines?.length) throw new Error(`#${old.n} to @${old.handle ?? '?'} is part-way through, ${old.sentLines.length} of its lines are out: change or drop it instead of sending them something new`)
    takeOut(queue, old.n, `replaced by #${next.n}`)
  }
  if (stopped.length) events.push(...resumeWaiting(queue, handoff.approvedBy, handoff.window, rng, now, new Set(stopped.map((i) => i.n))))
  if (replaced.length) queue.approval = approveQueue(queue, handoff.approvedBy, now).approval
  return events
}

export function tryHandoff(queue: Queue, handoff: QueueHandoff, rng: Rng, now: Date): { queue: Queue; events: PlanEvent[]; refused: string | null } {
  const next = structuredClone(queue)
  try {
    return { queue: next, events: applyHandoff(next, handoff, rng, now), refused: null }
  } catch (error) {
    return { queue, events: [], refused: error instanceof Error ? error.message : String(error) }
  }
}

export function readyRun(queue: Queue, minGap: number, now: Date): void {
  const events = queue.randomRun?.events ?? []
  queue.randomRun = { planned: now.toISOString(), window: queue.randomRun?.window ?? '2m', minGap, events: events.filter((e) => !open(e)) }
}

export const waitingItems = (queue: Queue) => queue.items.filter((i) => i.status === 'pending')

export function resumeWaiting(queue: Queue, by: string, window: string | undefined, rng: Rng, now: Date, only?: ReadonlySet<number>): PlanEvent[] {
  const run = queue.randomRun!
  const planned = new Set(run.events.filter(open).map((e) => e.n))
  const waiting = waitingItems(queue).filter((i) => !planned.has(i.n) && (!only || only.has(i.n)))
  const times = fitTimes(run.events.filter((e) => !e.skipped).map((e) => new Date(e.done ?? e.at).getTime() / 1000), waiting.length, now.getTime() / 1000 + 30, parseSpan(window ?? windowFor(waiting.length, run.minGap)), run.minGap, rng)
  const events: PlanEvent[] = waiting.map((item, i) => ({ n: item.n, kind: 'reply', at: new Date(Math.round(times[i]!) * 1000).toISOString() }))
  run.events.push(...events)
  queue.approval = approveQueue(queue, by, now).approval
  return events
}

export const hasIncoming = (account: string) => waitingIncoming(accountQueuePath(account)) > 0
