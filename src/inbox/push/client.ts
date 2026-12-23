import { existsSync, watch } from 'node:fs'
import { takeAsks } from '../../memory/cardAsks/index'
import { readPending } from '../pending/index'
import { deleteState, getState, putState } from '../../storage/state/index'
import { harnessOff } from '../../agentHooks/harness/off/client'
import { db } from '../store/index'
import { inboxRoot } from '../watch/index'
import { PUSH_ALERT_CHARS, PUSH_BUSY_RETRY_MS, PUSH_FALLBACK_MS, PUSH_LABEL_WAIT_MS, PUSH_LINE_CHARS, PUSH_MARK_MS, PUSH_SETTLE_MS, type InboxMark, type InboxWait, type PendingReader, type PushBatch, type PushLabel, type PushQuiet, type QuietUntil } from './types'

export function batchOf(reader: string, host: string, read: PendingReader = readPending): PushBatch | null {
  const pending = read(reader)
  const mentions = (pending.mentions?.length ?? 0) + (pending.asks?.length ?? 0)
  if (!pending.messages.length && !pending.alerts.length && !mentions) return null
  if (!pending.text) return null
  return { reader, host, count: pending.messages.length + mentions, context: pending.text }
}

function fittedLine(line: string): string[] {
  const indent = `${/^ */.exec(line)![0]}  `
  const rows: string[] = []
  let rest = line
  while (rest.length > PUSH_LINE_CHARS) {
    const at = Math.max(rest.lastIndexOf(' ', PUSH_LINE_CHARS), rest.lastIndexOf(',', PUSH_LINE_CHARS - 1) + 1)
    const cut = at > PUSH_LINE_CHARS / 2 ? at : /[\ud800-\udbff]/.test(rest[PUSH_LINE_CHARS - 1]!) ? PUSH_LINE_CHARS - 1 : PUSH_LINE_CHARS
    rows.push(rest.slice(0, cut).trimEnd())
    rest = `${indent}${rest.slice(cut).trimStart()}`
  }
  return [...rows, rest]
}

export function pushAlerts(batch: PushBatch): string[] {
  if (batch.host !== 'claudeCode') return [JSON.stringify(batch)]
  const alerts: string[] = []
  for (const row of batch.context.split('\n').filter((line) => line.trim()).flatMap(fittedLine)) {
    const last = alerts[alerts.length - 1]
    if (last !== undefined && last.length + row.length + 1 <= PUSH_ALERT_CHARS) alerts[alerts.length - 1] = `${last}\n${row}`
    else alerts.push(row)
  }
  return alerts
}

export const quietUntil: QuietUntil = (now) => {
  const row = getState<PushQuiet>('pushQuiet', 'all')
  const at = row ? Date.parse(row.body.until) : Number.NaN
  return at > now ? at : 0
}

export function setQuiet(minutes: number, by: string, now: number = Date.now()): string | null {
  if (minutes <= 0) {
    deleteState('pushQuiet', 'all')
    return null
  }
  const until = new Date(now + minutes * 60000).toISOString()
  putState('pushQuiet', 'all', { until, by } satisfies PushQuiet, now)
  return until
}

export const inboxMark: InboxMark = () => {
  try {
    const events = db().prepare('SELECT COALESCE(MAX(seq), 0) AS n FROM events').get() as { n: number }
    const alerts = db().prepare('SELECT COALESCE(MAX(id), 0) AS n FROM alerts').get() as { n: number }
    const asks = db().prepare("SELECT COALESCE(MAX(updatedAt), 0) AS n FROM state WHERE scope = 'cardAsk'").get() as { n: number }
    return `${events.n}:${alerts.n}:${asks.n}`
  } catch {
    return ''
  }
}

export const inboxWaitOf =
  (mark: InboxMark = inboxMark): InboxWait =>
  (root, ms, since) =>
    new Promise((resolve) => {
      let done = false
      let poll: ReturnType<typeof setInterval> | null = null
      let watcher: ReturnType<typeof watch> | null = null
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        if (poll) clearInterval(poll)
        try {
          watcher?.close()
        } catch {}
        setTimeout(resolve, PUSH_SETTLE_MS)
      }
      const timer = setTimeout(finish, ms)
      if (since !== undefined) {
        const moved = () => {
          if (mark() !== since) finish()
        }
        poll = setInterval(moved, PUSH_MARK_MS)
        moved()
      }
      try {
        if (!done && existsSync(root)) watcher = watch(root, { recursive: true }, (_event, name) => {
          if (!name || String(name).endsWith('watch.log')) finish()
        })
      } catch {}
    })

export const waitForInbox: InboxWait = inboxWaitOf()

export async function pushLoop(
  reader: string,
  host: string,
  emit: (batch: PushBatch) => unknown,
  options: { root?: string; fallbackMs?: number; read?: PendingReader; wait?: InboxWait; mark?: InboxMark | null; rounds?: number; quiet?: QuietUntil; now?: () => number; label?: PushLabel; beat?: () => Promise<unknown> } = {},
): Promise<number> {
  const root = options.root ?? inboxRoot()
  const wait = options.wait ?? waitForInbox
  let sent = 0
  const now = options.now ?? Date.now
  const quiet = options.quiet ?? quietUntil
  const mark = options.mark === undefined ? (options.read ? null : inboxMark) : options.mark
  for (let round = 0; options.rounds === undefined || round < options.rounds; round++) {
    if (options.beat) await options.beat().catch(() => null)
    if (harnessOff()) {
      await wait(root, Math.min(5000, options.fallbackMs ?? PUSH_FALLBACK_MS))
      continue
    }
    const until = quiet(now())
    if (until) {
      const asked = options.read ? { asks: [], text: null } : takeAsks(reader)
      if (asked.text) {
        await emit({ reader, host, count: asked.asks.length, context: asked.text })
        sent++
      }
      await wait(root, Math.max(1000, Math.min(until - now(), options.fallbackMs ?? PUSH_FALLBACK_MS)), mark ? mark() : undefined)
      continue
    }
    const since = mark ? mark() : undefined
    if (options.label) await Promise.race([options.label().catch(() => 0), new Promise((resolve) => setTimeout(resolve, PUSH_LABEL_WAIT_MS))])
    let batch: ReturnType<typeof batchOf> = null
    try {
      batch = batchOf(reader, host, options.read)
    } catch (error) {
      if (!/SQLITE_BUSY|database is locked/i.test(String((error as { code?: string }).code ?? error))) throw error
      await wait(root, PUSH_BUSY_RETRY_MS)
      continue
    }
    if (batch) {
      await emit(batch)
      sent++
    }
    await wait(root, options.fallbackMs ?? PUSH_FALLBACK_MS, since)
  }
  return sent
}
