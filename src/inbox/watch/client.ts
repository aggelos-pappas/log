import { clearDeadQueueLockRows } from '../../twitter/queue/store/index'
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { hostname } from 'node:os'
import { dirname, join, relative } from 'node:path'
import type { Database } from 'bun:sqlite'
import { twitterStateRoot } from '../../directApi/engine/index'
import { governorDailyCap, governorDay } from '../../directApi/governor/helpers/index'
import { GOVERNOR_FILE } from '../../directApi/governor/types'
import { personKeyOf, sameChatId } from '../../twitter/dm/person/index'
import { SHARED_SESSION } from '../../agentHooks/sessionOffsets/index'
import { mediaLine, mediaOf } from '../../media/describer/index'
import { checkVoiceQueue, tellDescriberCrash } from '../../media/voiceQueue/helpers/health'
import { addAlertRow, announceGap, appendEvent, db, dropFence, GAP_ANNOUNCE_MS, markGap, openGapOf, holdFence, eventIdOf, eventsAfter, immediate, importPendingFile, retirePendingFile, lastEventAt, latestSeq, markStage, namedLabel, openGap, readCursor, UNNAMED, writeCursor } from '../store/index'
import type { GapRow, StoredEvent } from '../store/index'
import { lastWordOf, waitingOf } from '../lastWord/index'
import { STALE_MS } from '../relay/types'
import { WATCHER_PLATFORMS } from '../../platformKit/watcher/types'
import type { WatcherPlatform } from '../../platformKit/watcher/types'
import { POLL_LOCK_SECONDS, POLL_MAX_SECONDS, POLL_MIN_SECONDS } from './types'
import type { InboxMessage, InboxReader, InboxThread, PollPlan, SeenThreads } from './types'
import { logHome } from '../../config/logHome/index'
import { readEngineStore } from '../../storage/engineStore/index'
import { placeNameOf } from '../../storage/platform/index'
import { getState, putState } from '../../storage/state/index'

export function inboxRoot(): string {
  return process.env.LOG_INBOX_STATE || join(logHome(), 'inbox')
}

const pendingPath = () => join(inboxRoot(), 'pending.jsonl')
const deliveredPath = () => join(inboxRoot(), 'delivered')
const SHARED_READER = 'shared'
const planPath = () => join(inboxRoot(), 'next.json')
const seenPath = (platform: string, account: string) => join(inboxRoot(), platform, account, 'seen.json')
const watchPidPath = (platform: string, account: string) => join(inboxRoot(), platform, account, 'watch.pid')

function readJson<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return fallback
  }
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, JSON.stringify(value, null, 2))
}

export function newMessages(platform: string, account: string, threads: InboxThread[], seen: SeenThreads, now: Date): { messages: InboxMessage[]; seen: SeenThreads } {
  const next: SeenThreads = { ...seen }
  const messages: InboxMessage[] = []
  for (const t of threads) {
    if (!t.lastAt) continue
    const key = personKeyOf(t.conversationId)
    const before = [next[key], seen[t.conversationId]].filter(Boolean).sort().pop()
    next[key] = before && before > t.lastAt ? before : t.lastAt
    if (t.lastFromMe || (before && t.lastAt <= before)) continue
    messages.push({ platform, account, conversationId: t.conversationId, with: t.with, text: t.lastText ?? '', at: t.lastAt, box: t.box, seenAt: now.toISOString() })
  }
  return { messages, seen: next }
}

function messageOf(row: StoredEvent): InboxMessage {
  const media = (mediaOf([row.eventId]).get(row.eventId) ?? []).map(mediaLine)
  const payload = (() => {
    try {
      return JSON.parse(row.payload) as Record<string, unknown>
    } catch {
      return {}
    }
  })()
  return { platform: row.platform, account: row.account, conversationId: row.conversationId, with: namedLabel(row.platform, row.account, row.withWho, String(payload.senderId ?? payload.userId ?? payload.authorId ?? '')), text: [row.text, ...media].filter(Boolean).join(" "), ...(typeof payload.chatName === 'string' && payload.chatName ? { chatName: payload.chatName } : {}), at: row.sourceAt || row.receivedAt, box: row.box, seenAt: row.receivedAt, ...(typeof payload.workspace === 'string' && payload.workspace ? { workspace: payload.workspace } : {}) }
}

function migrated(): void {
  importPendingFile(pendingPath())
  retirePendingFile(pendingPath())
}

export function addPending(messages: readonly InboxMessage[]): void {
  if (!messages.length) return
  migrated()
  for (const m of messages) appendEvent({ platform: m.platform, account: m.account, conversationId: m.conversationId, type: 'message', with: m.with, text: m.text, box: m.box, payload: m, sourceAt: m.at, receivedAt: m.seenAt || m.at, eventId: eventIdOf(m) })
}

export function incomingSince(platform: string, account: string, inChat: string | ((conversationId: string) => boolean), since: string): InboxMessage[] {
  const matches = typeof inChat === 'string' ? (id: string) => sameChatId(platform, id, inChat) : inChat
  const rows = db().prepare(`SELECT * FROM events WHERE platform = ? AND account = ? AND type = 'message' AND receivedAt > ? ORDER BY seq`).all(platform, account, since) as StoredEvent[]
  return rows.filter((row) => matches(row.conversationId)).map(messageOf)
}

export function interruptedLines(account: string, heard: readonly InboxMessage[], held: readonly string[], sentCount: number, total: number): string[] {
  return [
    `>>> INTERRUPTED: ${account}: ${sentCount} of ${total} sent, then they wrote while it was going out, so the rest was held:`,
    ...heard.map((m) => `  ${m.with || 'they'} at ${m.at}: "${m.text}"`),
    ...held.map((p) => `  not sent: ${p}`),
    'Read them and answer what they said before sending anything else (rule 109).',
  ]
}

export function pollReaders(readers: readonly InboxReader[], now: Date = new Date()): InboxMessage[] {
  const found: InboxMessage[] = []
  for (const reader of readers) {
    for (const account of reader.accounts()) {
      const threads = reader.read(account)
      if (!threads) continue
      const key = `${reader.platform}:${account}`
      const held = getState<SeenThreads>('inboxSeen', key, { legacyFile: seenPath(reader.platform, account) }, db())
      const { messages, seen } = newMessages(reader.platform, account, threads, held?.body ?? {}, now)
      putState('inboxSeen', key, seen, now.getTime(), db())
      if (!held) continue
      const fresh = messages.filter((m) => !found.some((f) => f.account === m.account && f.with === m.with && f.text === m.text))
      found.push(...fresh.filter((m, i) => fresh.findIndex((o) => o.with === m.with && o.text === m.text) === i))
    }
  }
  addPending(found)
  return found
}

export function hookReaderOf(raw: string): string {
  try {
    const input = JSON.parse(raw || '{}') as { session_id?: string; agent_id?: string }
    const clean = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
    const session = input.session_id ? clean(input.session_id) : SHARED_SESSION
    return input.agent_id ? `${session}_${clean(input.agent_id)}` : session || SHARED_SESSION
  } catch {
    return SHARED_SESSION
  }
}

export function takePending(reader?: string): InboxMessage[] {
  migrated()
  const key = reader ?? SHARED_READER
  return immediate(() => {
    const cursor = readCursor(key)
    const latest = latestSeq()
    if (cursor === null && reader !== undefined) {
      writeCursor(key, latest)
      return []
    }
    const rows = eventsAfter(cursor ?? 0, { type: 'message' }).filter((row) => row.source !== 'backfill')
    if (latest !== cursor) writeCursor(key, latest)
    const now = new Date()
    for (const row of rows) markStage(row.eventId, 'shown', now)
    return rows.map(messageOf)
  })
}

export function claimPoll(now: Date = new Date(), random: () => number = Math.random): boolean {
  if (process.env.LOG_INBOX_POLL === 'off') return false
  getState<PollPlan>('inboxPoll', 'plan', { legacyFile: planPath() }, db())
  return immediate((handle) => {
    const plan = getState<PollPlan & { lockedAt?: number | null }>('inboxPoll', 'plan', {}, handle)?.body
    if (plan && Date.parse(plan.nextAt) > now.getTime()) return false
    if (plan?.lockedAt && now.getTime() - plan.lockedAt < POLL_LOCK_SECONDS * 1000) return false
    const wait = POLL_MIN_SECONDS + random() * (POLL_MAX_SECONDS - POLL_MIN_SECONDS)
    putState('inboxPoll', 'plan', { nextAt: new Date(now.getTime() + wait * 1000).toISOString(), lockedAt: now.getTime() }, now.getTime(), handle)
    return true
  })
}

export function releasePoll(): void {
  const plan = getState<PollPlan & { lockedAt?: number | null }>('inboxPoll', 'plan', {}, db())?.body
  if (plan?.lockedAt) putState('inboxPoll', 'plan', { ...plan, lockedAt: null }, Date.now(), db())
}

const WATCHER_FATAL = /: (accountNotFound|sessionDead): |didn't send READY/
const WATCHER_UNANSWERED = /didn't send READY/

export const START_GRACE_MS = 2 * 60_000

export const UNANSWERED_RETRY_MS = 5 * 60_000

export function sessionCheckedSince(platform: string, account: string, since: number): boolean {
  const session = readJson<{ sessionState?: string; checkedAt?: string }>(join(dirname(inboxRoot()), platform, account, 'session.json'), {})
  return session.sessionState === 'loggedIn' && Date.parse(session.checkedAt ?? '') > since
}

export function watchLogMark(platform: string, account: string): { log: string; offset: number } {
  const log = join(inboxRoot(), platform, account, 'watch.log')
  return { log, offset: existsSync(log) ? statSync(log).size : 0 }
}

export function watcherGone(platform: string, account: string, now: number = Date.now()): boolean {
  const session = readJson<{ sessionState?: string }>(join(dirname(inboxRoot()), platform, account, 'session.json'), {})
  if (session.sessionState === 'loggedOut') return true
  const path = join(inboxRoot(), platform, account, 'watch.log')
  if (!existsSync(path)) return false
  const lines = readFileSync(path, 'utf8').trim().split('\n').filter((l) => l.includes(': '))
  if (!lines.length || !WATCHER_FATAL.test(lines[lines.length - 1])) return false
  if (session.sessionState === 'loggedIn' && WATCHER_UNANSWERED.test(lines[lines.length - 1]) && now - statSync(path).mtimeMs > UNANSWERED_RETRY_MS) return false
  return !sessionCheckedSince(platform, account, statSync(path).mtimeMs)
}

export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as { code?: string }).code === 'EPERM'
  }
}

export function ownStartedAt(): string {
  return new Date(Date.now() - process.uptime() * 1000).toISOString()
}

export const NOT_OURS_STARTED_AT = new Date(0).toISOString()

function notOurs(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return false
  } catch (error) {
    return (error as { code?: string }).code === 'EPERM'
  }
}

export function processStartedAt(pid: number): string | null {
  if (notOurs(pid)) return NOT_OURS_STARTED_AT
  try {
    const run = process.platform === 'win32'
      ? spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToUniversalTime().ToString('o')`], { encoding: 'utf8', timeout: 10_000, windowsHide: true })
      : spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', timeout: 5_000, windowsHide: true })
    const text = String(run.stdout ?? '').trim()
    const at = Date.parse(text)
    return run.status === 0 && Number.isFinite(at) ? new Date(at).toISOString() : null
  } catch {
    return null
  }
}

export function sameProcess(storedStartedAt: string | null | undefined, actualStartedAt: string | null, toleranceMs = 5_000): boolean {
  if (!storedStartedAt || !actualStartedAt) return true
  return Math.abs(Date.parse(storedStartedAt) - Date.parse(actualStartedAt)) <= toleranceMs
}

export function coolingDown(stateRoot: string, account: string, now: Date = new Date(), dailyCap: number = governorDailyCap()): boolean {
  const state = readJson<{ cooldown_until?: number; day?: string; day_count?: number }>(join(stateRoot, account, GOVERNOR_FILE), {})
  if (typeof state.cooldown_until === 'number' && state.cooldown_until * 1000 > now.getTime()) return true
  return state.day === governorDay(now) && typeof state.day_count === 'number' && state.day_count >= dailyCap
}

const ALERTS_READER = (reader: string) => `alerts:${reader}`

export function watchHolder(platform: string, account: string, alive: (pid: number) => boolean = processAlive): number {
  const row = db().prepare("SELECT pid FROM owners WHERE platform = ? AND account = ? AND status != 'stopped'").get(platform, account) as { pid: number } | null
  return row && alive(row.pid) ? row.pid : 0
}

export function addAlert(alert: { platform: string; account: string; kind: string; detail: string }, now: Date = new Date()): void {
  addAlertRow(alert, now)
}

export function heartbeatStale(heartbeat: string, now: number = Date.now()): boolean {
  return !(Math.abs(now - Date.parse(heartbeat)) < STALE_MS)
}

export function ownerPidReused(row: { pid: number; heartbeat: string; pidStartedAt: string | null }, startedOf: (pid: number) => string | null = processStartedAt, now: number = Date.now()): boolean {
  if (!heartbeatStale(row.heartbeat, now)) return false
  return !sameProcess(row.pidStartedAt, startedOf(row.pid))
}

interface OwnerProcess {
  pid: number
  heartbeat: string
  pidStartedAt: string | null
}

function ownerProcessOf(platform: string, account: string): OwnerProcess | null {
  return db().prepare("SELECT pid, heartbeat, pidStartedAt FROM owners WHERE platform = ? AND account = ? AND status != 'stopped'").get(platform, account) as OwnerProcess | null
}

export function claimWatcher(platform: string, account: string, pid: number = process.pid, alive: (pid: number) => boolean = processAlive, now: Date = new Date(), startedOf: (pid: number) => string | null = processStartedAt): { ok: true; generation: number } | { ok: false; holder: number } {
  const before = ownerProcessOf(platform, account)
  const reusedPid = before && before.pid !== pid && alive(before.pid) && ownerPidReused(before, startedOf, now.getTime()) ? before.pid : null
  const claimed = immediate((handle) => {
    const row = handle.prepare('SELECT pid, generation, heartbeat, status, pidStartedAt FROM owners WHERE platform = ? AND account = ?').get(platform, account) as { pid: number; generation: number; heartbeat: string; status: string; pidStartedAt: string | null } | null
    if (row && row.pid === pid && row.status !== 'stopped' && sameProcess(row.pidStartedAt, pid === process.pid ? ownStartedAt() : null)) return { ok: true as const, generation: row.generation }
    if (row && row.pid !== pid && row.status !== 'stopped' && !(row.pid === reusedPid && row.heartbeat === before?.heartbeat) && alive(row.pid)) {
      addAlertRow({ platform, account, kind: 'duplicateWatcher', detail: `a second ${platform} watcher (pid ${pid}) tried to start for ${account} while pid ${row.pid} owns it; it was refused and exited, so there is still one process` }, now, handle)
      return { ok: false as const, holder: row.pid }
    }
    const stamp = now.toISOString()
    const fromAt = row?.heartbeat ?? lastEventAt(platform, account, handle)
    const held = isWatched(platform) ? null : openGapOf(platform, account, handle)
    if (isWatched(platform) && fromAt) openGap(platform, account, fromAt, row ? 'ownerRestarted' : 'noOwner', now, handle)
    if (held) markGap(held.id, 'closed', 'this process reads no inbox, so it never has a gap to fill', 0, now)
    const generation = (row?.generation ?? 0) + 1
    handle.prepare(`INSERT INTO owners (platform, account, pid, hostname, startedAt, heartbeat, status, generation, pidStartedAt, staleSeenAt) VALUES (?, ?, ?, ?, ?, ?, 'starting', ?, ?, NULL) ON CONFLICT(platform, account) DO UPDATE SET pid = excluded.pid, hostname = excluded.hostname, startedAt = excluded.startedAt, heartbeat = excluded.heartbeat, status = 'starting', port = 0, token = '', subscribers = 0, generation = excluded.generation, pidStartedAt = excluded.pidStartedAt, staleSeenAt = NULL`).run(platform, account, pid, hostname(), stamp, stamp, generation, pid === process.pid ? ownStartedAt() : null)
    return { ok: true as const, generation }
  })
  if (claimed.ok && pid === process.pid) holdFence(platform, account, claimed.generation)
  if (claimed.ok) {
    mkdirSync(join(inboxRoot(), platform, account), { recursive: true })
    writeFileSync(watchPidPath(platform, account), String(pid))
  }
  return claimed
}

export function releaseWatcher(platform: string, account: string, pid: number = process.pid): void {
  if (pid === process.pid) dropFence(platform, account)
  db().prepare("UPDATE owners SET status = 'stopped', port = 0, token = '', subscribers = 0, heartbeat = ? WHERE platform = ? AND account = ? AND pid = ?").run(new Date().toISOString(), platform, account, pid)
  const path = watchPidPath(platform, account)
  if (existsSync(path) && Number(readFileSync(path, 'utf8').trim()) === pid) rmSync(path, { force: true })
}

export function announceLateGaps(now: Date = new Date(), handle: Database = db()): number {
  const late = handle.prepare("SELECT * FROM gaps WHERE status IN ('open', 'catchingUp') AND openedAt <= ?").all(new Date(now.getTime() - GAP_ANNOUNCE_MS).toISOString()) as GapRow[]
  return late.filter((gap) => isWatched(gap.platform) && announceGap(gap, now, handle)).length
}

export function takeAlerts(reader: string): string[] {
  const key = ALERTS_READER(reader)
  return immediate(() => {
    announceLateGaps()
    const cursor = readCursor(key)
    const latest = (db().prepare('SELECT COALESCE(MAX(id), 0) AS id FROM alerts').get() as { id: number }).id
    const from = cursor === null ? Math.max(0, latest - 5) : cursor
    if (latest !== cursor) writeCursor(key, latest)
    const rows = db().prepare('SELECT * FROM alerts WHERE id > ? AND id <= ? ORDER BY id').all(from, latest) as { platform: string; account: string; kind: string; detail: string; at: string }[]
    return rows.map((a) => `!!! ${a.kind.toUpperCase()} ${a.platform} ${a.account} at ${a.at}: ${a.detail}`)
  })
}

function unclaimedStart(platform: string, account: string, pid: number, writtenAtMs: number, startedOf: (pid: number) => string | null, now: number): 'waits' | 'hung' | 'gone' {
  const started = startedOf(pid)
  if (!started) return 'waits'
  if (started === NOT_OURS_STARTED_AT || pidReused(pid, writtenAtMs, () => started)) return 'gone'
  const row = db().prepare('SELECT pidStartedAt FROM owners WHERE platform = ? AND account = ? AND pid = ?').get(platform, account, pid) as { pidStartedAt: string | null } | null
  if (row && sameProcess(row.pidStartedAt, started)) return 'gone'
  return Math.abs(now - writtenAtMs) < START_GRACE_MS ? 'waits' : 'hung'
}

const provenOwner = (owner: OwnerProcess, startedAt: string | null): boolean => !!startedAt && sameProcess(owner.pidStartedAt, startedAt)

export function ensureLiveWatchers(platform: string, accounts: readonly string[], start: (account: string) => number | null, alive: (pid: number) => boolean = processAlive, startedOf: (pid: number) => string | null = processStartedAt, kill: (pid: number) => void = killTree, now: number = Date.now()): string[] {
  if (process.env.LOG_INBOX_POLL === 'off') return []
  const started: string[] = []
  for (const account of accounts) {
    const path = watchPidPath(platform, account)
    const pid = Number(existsSync(path) ? readFileSync(path, 'utf8').trim() : '') || 0
    const owner = ownerProcessOf(platform, account)
    if (owner && alive(owner.pid) && !ownerPidReused(owner, startedOf, now)) {
      if (owner.pid !== pid && provenOwner(owner, startedOf(owner.pid))) writeJson(path, owner.pid)
      continue
    }
    if (pid && pid !== owner?.pid && alive(pid)) {
      const unclaimed = unclaimedStart(platform, account, pid, statSync(path).mtimeMs, startedOf, now)
      if (unclaimed === 'waits') continue
      if (unclaimed === 'hung') {
        kill(pid)
        addAlert({ platform, account, kind: 'watcherNeverClaimed', detail: `the ${platform} watcher (pid ${pid}) was started and never took the account, so it was stopped and started again` })
      }
    }
    if (watcherGone(platform, account)) continue
    const child = start(account)
    if (!child) continue
    writeJson(path, child)
    started.push(account)
  }
  return started
}

const OWNER_CODE: readonly string[] = [join('src', 'inbox'), join('src', 'platformKit'), join('src', 'directApi')]

export const WATCHER_CODE: Readonly<Record<WatcherPlatform, readonly string[]>> = {
  twitter: [...OWNER_CODE, join('python', 'twitterApi'), join('python', 'platformKit'), join('vendor', 'twikit', 'twikit')],
  discord: [...OWNER_CODE, join('python', 'discordApi'), join('python', 'platformKit'), join('vendor', 'endcord', 'endcord')],
  slack: [...OWNER_CODE, join('python', 'slackApi'), join('python', 'platformKit'), join('vendor', 'gabrielSlack', 'gabriel')],
  instagram: [...OWNER_CODE, join('python', 'instagramApi'), join('python', 'platformKit'), join('vendor', 'instagrapi', 'instagrapi')],
  telegram: [...OWNER_CODE, join('python', 'telegramApi'), join('python', 'platformKit'), join('vendor', 'telegramClient')],
  gmail: [...OWNER_CODE, join('python', 'gmailApi'), join('python', 'platformKit'), join('vendor', 'workingGmail', 'working_gmail')],
}
const CODE_FILE = /\.(ts|py)$/

const TEST_FILE = /(\.test\.ts|^test_.*\.py|_test\.py)$/
export const CODE_SETTLE_MS = 10 * 60_000
const UNDONE_KEPT_MS = 24 * 60 * 60_000

function newestIn(dir: string): number {
  let newest = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__pycache__' || entry.name.startsWith('.')) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) newest = Math.max(newest, newestIn(path))
    else if (CODE_FILE.test(entry.name)) newest = Math.max(newest, statSync(path).mtimeMs)
  }
  return newest
}

function codeFilesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === '__pycache__' || entry.name.startsWith('.')) return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return codeFilesIn(path)
    return CODE_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [path] : []
  })
}

interface UndoneEdit {
  from: number
  to: number
}

interface CodeKept {
  hash: string
  stamp: number
  seen: { hash: string; since: number; from: number } | null
  undone: UndoneEdit[]
}

interface WatcherCode extends CodeKept {
  checkedAt: number
  signature: string
}

export function runsOldCode(repo: string, platform: string, now: Date = new Date(), everyMs = 60_000, settleMs = CODE_SETTLE_MS): (startedAt: number) => boolean {
  const kept = lookAtCode(repo, platform, now, everyMs, settleMs)
  return (startedAt) => startedOnOldCode(kept, startedAt, now.getTime(), settleMs)
}

export function lookAtCode(repo: string, platform: string, now: Date, everyMs: number, settleMs: number): CodeKept {
  const at = now.getTime()
  const row = getState<WatcherCode>('watcherCode', platform, {}, db())?.body ?? null
  const kept = row && { ...row, undone: Array.isArray(row.undone) ? row.undone : [] }
  if (kept && Math.abs(at - kept.checkedAt) < everyMs) return kept
  const files = (isWatched(platform) ? WATCHER_CODE[platform] : []).map((d) => join(repo, d)).filter((d) => existsSync(d)).flatMap(codeFilesIn).sort()
  const facts = files.map((path) => ({ path, of: statSync(path) }))
  const signature = createHash('sha256').update(facts.map((f) => `${f.path}|${f.of.size}|${f.of.mtimeMs}`).join('\n')).digest('hex')
  const saved = kept?.signature !== signature
  const hash = kept && !saved ? (kept.seen?.hash ?? kept.hash) : files.reduce((sum, path) => sum.update(`${relative(repo, path)}\0`).update(readFileSync(path)), createHash('sha256')).digest('hex')
  const next = kept ? codeAfterCheck(kept, hash, at, settleMs, saved, kept.checkedAt) : { hash, stamp: Math.max(0, ...facts.map((f) => f.of.mtimeMs)), seen: null, undone: [] }
  putState('watcherCode', platform, { ...next, checkedAt: at, signature }, at, db())
  return next
}

export function codeAfterCheck(kept: CodeKept, hash: string, at: number, settleMs: number, saved: boolean, lastLook: number): CodeKept {
  const from = Math.min(kept.seen?.from ?? at, saved ? lastLook : at)
  const undone = kept.undone.filter((edit) => at - edit.to < UNDONE_KEPT_MS)
  if (hash === kept.hash) return { hash, stamp: kept.stamp, seen: null, undone: saved || kept.seen ? withEdit(undone, { from, to: at }) : undone }
  const since = kept.seen?.hash === hash && !saved ? Math.min(kept.seen.since, at) : at
  if (at - since >= settleMs) return { hash, stamp: since, seen: null, undone: [] }
  return { hash: kept.hash, stamp: kept.stamp, seen: { hash, since, from }, undone }
}

function withEdit(undone: readonly UndoneEdit[], edit: UndoneEdit): UndoneEdit[] {
  const last = undone.at(-1)
  return last && edit.from <= last.to ? [...undone.slice(0, -1), { from: Math.min(last.from, edit.from), to: edit.to }] : [...undone, edit]
}

export function startedOnOldCode(kept: CodeKept, startedAt: number, at: number, settleMs: number): boolean {
  if (startedAt < kept.stamp) return true
  const last = kept.undone.at(-1)
  if (kept.seen || !last || at - last.to < settleMs) return false
  return kept.undone.some((edit) => startedAt >= edit.from && startedAt < edit.to)
}

const DESCRIBER_CODE: readonly string[] = [join('src', 'media'), join('src', 'inbox', 'store'), join('src', 'storage'), join('scripts', 'media')]

export function describerCodeStamp(repo: string): number {
  return Math.max(0, ...DESCRIBER_CODE.map((d) => join(repo, d)).filter((d) => existsSync(d)).map(newestIn))
}

const KILL_WAIT_MS = 3_000

function waitGone(pid: number): void {
  const until = Date.now() + KILL_WAIT_MS
  while (processAlive(pid) && Date.now() < until) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50)
}

export function killTree(pid: number): void {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    waitGone(pid)
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try {
      process.kill(pid, 'SIGTERM')
    } catch {}
  }
  waitGone(pid)
}

export function pidReused(pid: number, writtenAtMs: number, startedOf: (pid: number) => string | null = processStartedAt, toleranceMs = 5_000): boolean {
  if (pid === process.pid || pid === process.ppid) return true
  const started = startedOf(pid)
  return started === NOT_OURS_STARTED_AT || (!!started && Date.parse(started) > writtenAtMs + toleranceMs)
}

function endedIn(platform: string, account: string, pid: number, startedAt: string): boolean {
  const row = db().prepare("SELECT pidStartedAt FROM owners WHERE platform = ? AND account = ? AND pid = ? AND status = 'stopped'").get(platform, account, pid) as { pidStartedAt: string | null } | null
  return !!row?.pidStartedAt && sameProcess(row.pidStartedAt, startedAt)
}

export function stopStaleWatchers(platform: string, accounts: readonly string[], stamp: number | ((startedAt: number) => boolean), alive: (pid: number) => boolean = processAlive, kill: (pid: number) => void = killTree, startedOf: (pid: number) => string | null = processStartedAt): string[] {
  const stopped: string[] = []
  for (const account of accounts) {
    const path = watchPidPath(platform, account)
    if (!existsSync(path)) continue
    const pid = Number(readFileSync(path, 'utf8').trim()) || 0
    const writtenAt = statSync(path).mtimeMs
    if (!pid || !alive(pid) || !(typeof stamp === 'number' ? writtenAt < stamp : stamp(writtenAt))) continue
    const startedAt = startedOf(pid)
    if (!startedAt) continue
    const owner = ownerProcessOf(platform, account)
    if (pidReused(pid, writtenAt, () => startedAt) || (owner?.pid === pid && !provenOwner(owner, startedAt))) {
      rmSync(path, { force: true })
      continue
    }
    if (endedIn(platform, account, pid, startedAt)) {
      rmSync(path, { force: true })
      continue
    }
    kill(pid)
    if (owner && owner.pid !== pid && alive(owner.pid) && provenOwner(owner, startedOf(owner.pid))) kill(owner.pid)
    rmSync(path, { force: true })
    stopped.push(account)
  }
  return stopped
}

export function clearDeadQueueLocks(_root: string = join(logHome(), 'queues'), alive: (pid: number) => boolean = processAlive): string[] {
  return clearDeadQueueLockRows(alive)
}

export function describerEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH'
  const separator = process.platform === 'win32' ? ';' : ':'
  const kept = String(env[key] ?? '').split(separator).filter((dir) => dir && !/msys64|mingw/i.test(dir))
  return { ...env, [key]: kept.join(separator) }
}

export function ensureDescriber(repo: string): string[] {
  const started = ensureLiveWatchers('model', ['describer'], () => startDescriber(repo))
  try {
    checkVoiceQueue()
  } catch (error) {
    console.error(`log: the voice note queue wasn't checked (${error instanceof Error ? error.message : String(error)})`)
  }
  return started
}

export function startDescriber(repo: string): number | null {
  const dir = join(inboxRoot(), 'model', 'describer')
  mkdirSync(dir, { recursive: true })
  try {
    tellDescriberCrash(dir)
  } catch {}
  const log = openSync(join(dir, 'watch.log'), 'a')
  try {
    const child = spawn('bun', [join(repo, 'scripts', 'media', 'describer.ts')], { cwd: repo, detached: true, stdio: ['ignore', log, log], windowsHide: true, env: describerEnv() })
    child.unref()
    return child.pid ?? null
  } finally {
    closeSync(log)
  }
}

export function localTime(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  const offset = -at.getTimezoneOffset()
  const zone = `UTC${offset >= 0 ? '+' : '-'}${Math.floor(Math.abs(offset) / 60)}${offset % 60 ? `:${pad(Math.abs(offset) % 60)}` : ''}`
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())} the owner's time (${zone})`
}

export type ReplyMode = 'ask' | 'auto'

const AUTO_RULE = 'Send it straight away when it answers what they said and fits that conversation: the owner has given full authority to reply and follow up (rule 108). Then tell the owner what they said and what went out. Hold it and ask him only when it would book a meeting, make a promise, name a price or money, or you cannot tell what the conversation is about.'

const askRule = (platform: string) => `Do NOT send it. Replies on ${platform} are set to ask: show the owner what they said and your gated draft, then wait. Send only after the owner says, in this chat, to send that reply; nothing he said earlier counts. (The owner changes this with replies in log's harness settings, e.g. Hermes plugins.entries.log.replies, or ~/.logCli/settings.json.)`

function modeOf(value: unknown): ReplyMode | null {
  return value === 'ask' || value === 'auto' ? value : null
}

function modeFor(setting: unknown, platform: string): ReplyMode | null {
  if (typeof setting === 'string') {
    const parts = setting.split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length === 1 && !parts[0].includes('=')) return modeOf(parts[0])
    const named = Object.fromEntries(parts.map((p) => p.split('=').map((x) => x.trim())))
    return modeOf(named[platform]) ?? modeOf(named.default)
  }
  if (setting && typeof setting === 'object') {
    const named = setting as Record<string, unknown>
    return modeOf(named[platform]) ?? modeOf(named.default)
  }
  return null
}

export function settingsPath(): string {
  return process.env.LOG_SETTINGS || join(dirname(inboxRoot()), 'settings.json')
}

export function replyMode(platform: string, env: NodeJS.ProcessEnv = process.env, file: string = settingsPath()): ReplyMode {
  const fromHarness = modeFor(env.LOG_REPLIES, platform)
  if (fromHarness) return fromHarness
  if (existsSync(file)) {
    try {
      const fromFile = modeFor((JSON.parse(readFileSync(file, 'utf8')) as { replies?: unknown }).replies, platform)
      if (fromFile) return fromFile
    } catch {}
  }
  return 'ask'
}

export function sendRule(platform: string): string {
  return replyMode(platform) === 'auto' ? AUTO_RULE : askRule(platform)
}

export function placeLabel(m: Pick<InboxMessage, 'platform' | 'account' | 'conversationId'>): string {
  try {
    const place = placeNameOf(db(), m.platform, m.account, m.conversationId)
    return place ? ` in ${place}` : ''
  } catch {
    return ''
  }
}

interface WaitingChat {
  first: InboxMessage
  last: InboxMessage
  said: InboxMessage[]
}

function waitingChats(messages: readonly InboxMessage[]): WaitingChat[] {
  const chats = new Map<string, WaitingChat>()
  for (const m of messages) {
    const key = `${m.platform}|${m.account}|${m.conversationId}`
    const known = chats.get(key)
    chats.set(key, known ? { first: known.first, last: Date.parse(m.at) >= Date.parse(known.last.at) ? m : known.last, said: [...known.said, m] } : { first: m, last: m, said: [m] })
  }
  return [...chats.values()]
}

export function cardsCall(messages: readonly InboxMessage[]): string {
  const from = waitingChats(messages).map(({ first }) => ({ kind: 'waiting', chat: first.conversationId, platform: first.platform, account: first.account }))
  return `\`showCards\` ${JSON.stringify({ from })}`
}

function compactContext(head: string, messages: readonly InboxMessage[], where: (m: InboxMessage) => string): string {
  return [
    `>>> ${head}${messages.length === 1 ? '' : 'S'} (${messages.length})`,
    ...waitingChats(messages).flatMap(({ last, said }) => [`  ${where(last)} at ${localTime(last.at)} (chat ${last.conversationId}), ${said.length} ${said.length === 1 ? 'message' : 'messages'}:`, ...saidLines(said, messages.length > PUSH_SAID_MANY ? PUSH_SAID_SHORT : PUSH_SAID_CHARS)]),
    `  Show them to the owner as cards, not retold as text: ${cardsCall(messages)}`,
  ].join('\n')
}

function saidLines(messages: readonly InboxMessage[], most: number): string[] {
  const inOrder = [...messages].sort((left, right) => Date.parse(left.at) - Date.parse(right.at))
  const shown = inOrder.slice(-PUSH_SAID_LAST)
  const named = new Set(inOrder.map((m) => m.with)).size > 1
  const earlier = inOrder.length - shown.length
  return [
    ...(earlier ? [`    (${earlier} earlier, not shown here: read the chat)`] : []),
    ...shown.map((m) => {
      const said = (m.text ?? '').replace(/\s+/g, ' ').trim()
      const words = !said ? '(no text)' : said.length > most ? `"${said.slice(0, most).replace(/[\ud800-\udbff]$/, '')}…" (${said.length - most} more letters: read the chat)` : `"${said}"`
      return `    ${named ? `${m.with}: ` : ''}${words}`
    }),
  ]
}

const PUSH_SAID_CHARS = 1200
const PUSH_SAID_SHORT = 240
const PUSH_SAID_MANY = 12
const PUSH_SAID_LAST = 8

const GATE = 'draft from `voice` { to, with, context } (no text) in his words and length, using only facts the owner has said, and gate the draft with `voice` { to, with, context, text } until it passes'

type Steps = (account: string) => string

const REPLY_STEPS: Readonly<Record<WatcherPlatform, Steps>> = {
  discord: (account) => `read the chat first (\`discordRead\` { account: "${account}", channel: "<channel>", limit: 20 }), ${GATE}. ${sendRule('discord')} (\`discordSendLive\` { account: "${account}", channel: "<channel>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`,
  slack: (account) => `read the chat first (\`slackRead\` { account: "${account}", workspace: "<workspace>", chat: "<chat>", limit: 20 }), ${GATE}. ${sendRule('slack')} (\`slackSendLive\` { account: "${account}", workspace: "<workspace>", chat: "<chat>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`,
  telegram: (account) => `read the chat first (\`telegramRead\` { account: "${account}", chat: "<chat>", limit: 20 }), ${GATE}. ${sendRule('telegram')} (\`telegramSendLive\` { account: "${account}", chat: "<chat>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`,
  instagram: (account) => `read the thread first, never through the browser (\`instagramDms\` { account: "${account}", with: "<handle or thread>", limit: 20 }), ${GATE}. ${sendRule('instagram')} (\`instagramSendLive\` { account: "${account}", with: "<handle or thread>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`,
  twitter: (account) => `read their whole context first, old DMs and X Chat merged with what they did on the account's posts (\`twitterDms\` { account: "${account}", with: "<handle>" }, rule 109), ${GATE}. ${sendRule('twitter')} One reply goes out with \`twitterDmLive\` { account: "${account}", userId: "<id>", text: "<draft>", approvedBy: "the owner", confirmLive: true }; more than one goes through the account's one running queue (\`twitterQueueAdd\`, rule 107).`,
  gmail: (account) => `read the whole conversation first (\`gmailRead\` { account: "${account}", thread: "<chat>" }), ${GATE}. ${sendRule('gmail')} (\`gmailReplyLive\` { account: "${account}", thread: "<chat>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`,
}

export function replySteps(platform: string, account: string): string {
  const steps = isWatched(platform) ? REPLY_STEPS[platform] : null
  return steps ? steps(account) : `read the chat first (\`messagesRead\` { account: "${account}", chat: "<chat>" }), ${GATE}. ${sendRule(platform)} (\`messagesSendLive\` { account: "${account}", chat: "<chat>", text: "<draft>", approvedBy: "the owner", confirmLive: true }).`
}

function discordContext(messages: readonly InboxMessage[]): string {
  const { account } = messages[0]
  return compactContext('NEW DISCORD MESSAGE', messages, (m) => `${m.with}${placeLabel(m)} on discord ${m.account} (${m.box === 'dm' ? 'DM or group' : m.box === 'mention' ? 'mentioned you in a server channel' : m.box === 'talk' ? 'in a server channel conversation with you' : 'replied to you in a server channel'})`)
}

function slackContext(messages: readonly InboxMessage[]): string {
  const { account } = messages[0]
  return compactContext('NEW SLACK MESSAGE', messages, (m) => `${m.with} on slack ${m.account}${m.workspace ? ` in ${m.workspace}` : ''} (${m.box === 'dm' ? 'DM' : m.box === 'group' ? 'group DM' : 'mentioned you in a channel'})`)
}

function instagramContext(messages: readonly InboxMessage[]): string {
  const { account } = messages[0]
  return compactContext('NEW INSTAGRAM MESSAGE', messages, (m) => `@${m.with} on instagram ${m.account}`)
}

function telegramContext(messages: readonly InboxMessage[]): string {
  return compactContext('NEW TELEGRAM MESSAGE', messages, (m) => `${m.with}${placeLabel(m)} on telegram ${m.account} (${m.box === 'dm' ? 'DM' : m.box === 'group' ? 'in a small group you write in' : 'mentioned or replied to you in a group'})`)
}

function gmailContext(messages: readonly InboxMessage[]): string {
  return compactContext('NEW EMAIL', messages, (m) => `${m.with} on gmail ${m.account}${m.chatName ? `, "${m.chatName}"` : ''}`)
}

const CONTEXTS: Readonly<Record<WatcherPlatform, (messages: readonly InboxMessage[]) => string>> = {
  twitter: twitterContext,
  discord: discordContext,
  slack: slackContext,
  instagram: instagramContext,
  telegram: telegramContext,
  gmail: gmailContext,
}

function otherContext(messages: readonly InboxMessage[]): string {
  return compactContext('NEW MESSAGE', messages, (m) => `${m.with} on ${m.platform} ${m.account}`)
}

function isWatched(platform: string): platform is WatcherPlatform {
  return (WATCHER_PLATFORMS as readonly string[]).includes(platform)
}

export function inboxContext(messages: readonly InboxMessage[]): string | null {
  if (!messages.length) return null
  const parts = WATCHER_PLATFORMS.map((platform) => ({ of: CONTEXTS[platform], said: messages.filter((m) => m.platform === platform) }))
  parts.push({ of: otherContext, said: messages.filter((m) => !isWatched(m.platform)) })
  return parts.filter((p) => p.said.length).map((p) => p.of(p.said)).join('\n\n')
}

function twitterContext(messages: readonly InboxMessage[]): string {
  const { account } = messages[0]
  return compactContext('NEW MESSAGE', messages, (m) => `@${m.with} on ${m.platform} ${m.account}${m.box === 'xchat' ? ' (X Chat)' : ''}`)
}

export function twitterAccounts(root: string = twitterStateRoot()): string[] {
  if (!existsSync(root)) return []
  return readdirSync(root).filter((name) => readJson<{ sessionState?: string }>(join(root, name, 'session.json'), {}).sessionState === 'loggedIn')
}

interface StoredConversation {
  participants?: string[]
  handles?: Record<string, string>
  lastMs?: number | null
  lastSender?: string | null
  messages?: { time_ms?: number | null; text?: string | null }[]
}

export interface StoredWaiting {
  conversationId: string
  with: string
  at: string
  text: string
}

export function storedWaiting(account: string, root: string = twitterStateRoot(), limit = 12): { syncedAt: string | null; waiting: StoredWaiting[]; total: number } {
  const state = readEngineStore<{ syncedAt?: string | null; userId?: string; xchat?: Record<string, StoredConversation> }>('xInbox', account, join(root, account, 'inboxSync.json'), db())
  const words = lastWordOf({ platform: 'twitter', account })
  if (words.length) {
    const { waiting } = waitingOf(words)
    return { syncedAt: state?.syncedAt ?? waiting[0]?.lastAt ?? null, waiting: waiting.slice(0, limit).map((w) => ({ conversationId: w.conversationIds[0] ?? w.personKey, with: w.kind === 'dm' && w.with !== UNNAMED ? `@${w.with}` : w.with, at: w.lastAt, text: w.lastText })), total: waiting.length }
  }
  if (!state?.xchat || !state.userId) return { syncedAt: null, waiting: [], total: 0 }
  const rows: (StoredWaiting & { ms: number })[] = []
  for (const [conversationId, c] of Object.entries(state.xchat)) {
    if (!c.lastMs || !c.lastSender || c.lastSender === state.userId) continue
    const said = (c.messages ?? []).filter((m) => m.text != null)
    const last = said[said.length - 1]
    rows.push({ conversationId, with: (c.participants ?? []).map((id) => c.handles?.[id] ? `@${c.handles[id]}` : namedLabel('twitter', account, id, id)).join(', ') || namedLabel('twitter', account, null), at: new Date(c.lastMs).toISOString(), text: last && last.time_ms === c.lastMs ? String(last.text) : '(not loaded yet: twitterDms with their handle opens it)', ms: c.lastMs })
  }
  rows.sort((a, b) => b.ms - a.ms)
  return { syncedAt: state.syncedAt ?? null, waiting: rows.slice(0, limit).map(({ ms: _ms, ...r }) => r), total: rows.length }
}

export function storedInboxContext(accounts: readonly string[], root: string = twitterStateRoot()): string | null {
  const parts: string[] = []
  for (const account of accounts) {
    const { syncedAt, waiting, total } = storedWaiting(account, root)
    if (!syncedAt || !total) continue
    parts.push([
      `X inbox for ${account}, from the local store (synced ${localTime(syncedAt)}, live pushes added since; nothing was fetched for this): ${total} conversation${total === 1 ? '' : 's'} where they wrote last${total > waiting.length ? `, the newest ${waiting.length}` : ''}:`,
      ...waiting.map((w) => `  ${w.with} at ${localTime(w.at)}: "${w.text.replace(/\s+/g, ' ').slice(0, 160)}" (conversation ${w.conversationId})`),
      `  \`twitterDms\` { account: "${account}" } fetches only what is new since then (about 5 s); with: "<handle>" reads one person in full.`,
    ].join('\n'))
  }
  return parts.length ? parts.join('\n\n') : null
}

export function twitterThreads(account: string, repo: string): InboxThread[] | null {
  const run = spawnSync('bun', [join(repo, 'bin', 'log.ts'), 'twitter', 'dms', '--account', account, '--limit', '60', '--json'], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: process.env, windowsHide: true })
  try {
    const answer = JSON.parse(run.stdout) as { ok?: boolean; threads?: { conversationId: string; with: { handle?: string | null; userId: string }[]; lastAt?: string | null; lastFromMe: boolean; lastText?: string | null; box?: string }[] }
    if (!answer.ok || !answer.threads) return null
    return answer.threads.map((t) => ({ conversationId: t.conversationId, with: t.with.map((p) => namedLabel('twitter', account, p.handle ?? p.userId, p.userId)).join(', ') || 'someone not named yet', lastAt: t.lastAt ?? null, lastFromMe: t.lastFromMe, lastText: t.lastText ?? null, box: t.box ?? 'inbox' }))
  } catch {
    return null
  }
}

export function inboxReaders(repo: string): InboxReader[] {
  return [{ platform: 'twitter', accounts: () => twitterAccounts(), read: (account) => twitterThreads(account, repo) }]
}
