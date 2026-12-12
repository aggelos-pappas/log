import type { Database } from 'bun:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { db } from '../store/index'
import { processAlive, settingsPath } from '../watch/index'
import { mentionDeps, scanMentions, waitingMentions } from '../mention/index'
import type { MentionRow } from '../mention/types'
import { MENTION_MAX_ROWS } from '../mention/types'
import { lastActive, liveSessions, sessionLabel, sessionPushes } from '../sessions/index'
import type { LiveSession } from '../sessions/types'
import { ancestorsOf, harnessOfExe, pickWindow, readFocus } from '../focus/index'
import type { FocusRead } from '../focus/types'
import { PICK_SECONDS_DEFAULT } from '../focus/types'
import { deleteState, getState, putState } from '../../storage/state/index'
import { PICK_MODES, ROUTE_CHAT_PREFIX, ROUTE_PICKING_MS, ROUTE_SCOPE } from './types'
import type { ChatRoute, MentionRoute, PickMode, RouteChoice, RouteDeps, RouteResult } from './types'

function setting(env: NodeJS.ProcessEnv, name: string, key: string, file: string): string {
  const fromEnv = env[name]
  if (fromEnv) return fromEnv
  if (!existsSync(file)) return ''
  try {
    return String((JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>)[key] ?? '')
  } catch {
    return ''
  }
}

export function pickMode(env: NodeJS.ProcessEnv = process.env, file: string = settingsPath()): PickMode {
  const raw = setting(env, 'LOG_MENTION_PICK', 'mentionPick', file).trim()
  return (PICK_MODES as readonly string[]).includes(raw) ? (raw as PickMode) : 'ask'
}

export function pickSeconds(env: NodeJS.ProcessEnv = process.env, file: string = settingsPath()): number {
  const n = Number(setting(env, 'LOG_MENTION_PICK_SECONDS', 'mentionPickSeconds', file))
  return Number.isFinite(n) && n >= 3 && n <= 120 ? Math.round(n) : PICK_SECONDS_DEFAULT
}

export const routeDeps: RouteDeps = {
  handle: db,
  now: () => Date.now(),
  sessions: () => liveSessions(),
  focus: () => readFocus(),
  pick: (ask) => pickWindow(ask),
  mode: () => pickMode(),
  seconds: () => pickSeconds(),
  alive: processAlive,
}

export function chatKeyOfRow(row: Pick<MentionRow, 'platform' | 'account' | 'conversationId'>): string {
  return `${row.platform}:${row.account}:${row.conversationId}`
}

export function routeOf(messageKey: string, handle: Database = db()): MentionRoute | null {
  return getState<MentionRoute>(ROUTE_SCOPE, messageKey, {}, handle)?.body ?? null
}

export function routerRunning(sessions: readonly LiveSession[], now: number, alive: (pid: number) => boolean, except?: string): boolean {
  return sessions.some((s) => s.reader !== except && sessionPushes(s, now, alive))
}

export function mayTakeMention(reader: string, row: MentionRow, deps: Pick<RouteDeps, 'handle' | 'now' | 'sessions' | 'alive'> = routeDeps): boolean {
  const handle = deps.handle()
  const now = deps.now()
  const route = routeOf(row.messageKey, handle)
  if (route?.state === 'routed' && route.target === reader) return true
  const sessions = deps.sessions()
  if (route?.state === 'routed' && route.target && sessions.some((s) => s.reader === route.target)) return false
  if (route?.state === 'picking' && now - Date.parse(route.at) < ROUTE_PICKING_MS) return false
  return !routerRunning(sessions, now, deps.alive, reader)
}

export function focusedSessions(sessions: readonly LiveSession[], focus: FocusRead | null): LiveSession[] {
  if (!focus) return []
  const byAncestor = sessions.filter((s) => s.pids.some((pid) => ancestorsOf(pid, focus.processes).includes(focus.pid)))
  if (byAncestor.length) return byAncestor
  const harness = harnessOfExe(focus.name)
  return harness ? sessions.filter((s) => s.harness === harness) : []
}

export function chooseSession(sessions: readonly LiveSession[], focus: FocusRead | null, chatTarget: string | null): RouteChoice | null {
  if (!sessions.length) return null
  if (sessions.length === 1) return { session: sessions[0], by: 'only' }
  const focused = focusedSessions(sessions, focus).sort((a, b) => lastActive(b) - lastActive(a))
  if (focused.length) return { session: focused[0], by: 'focus' }
  const chat = chatTarget ? sessions.find((s) => s.reader === chatTarget) : undefined
  if (chat) return { session: chat, by: 'chat' }
  return { session: [...sessions].sort((a, b) => lastActive(b) - lastActive(a))[0], by: 'recent' }
}

function claimUnrouted(router: string, deps: RouteDeps, handle: Database, sessions: readonly LiveSession[]): MentionRow[] {
  return handle.transaction(() => {
    const now = deps.now()
    const live = new Set(sessions.map((s) => s.reader))
    const claimed: MentionRow[] = []
    for (const row of waitingMentions(handle, undefined, MENTION_MAX_ROWS)) {
      const route = routeOf(row.messageKey, handle)
      if (route?.state === 'routed' && route.target && live.has(route.target)) continue
      if (route?.state === 'picking' && now - Date.parse(route.at) < ROUTE_PICKING_MS) continue
      putState(ROUTE_SCOPE, row.messageKey, { state: 'picking', router, at: new Date(now).toISOString() } satisfies MentionRoute, now, handle)
      claimed.push(row)
    }
    return claimed
  }).immediate()
}

function pickBody(rows: readonly MentionRow[]): string {
  const first = rows[0]
  const said = rows.map((r) => `"${r.instruction.replace(/\s+/g, ' ').slice(0, 160) || '(no words after @log)'}"`).join('\n')
  return `You wrote @log on ${first.platform}${first.who && first.who !== first.conversationId ? ` with ${first.who}` : ''}:\n${said}\n\nWhich session should do it?`
}

export async function routeWaitingMentions(router: string, deps: RouteDeps = routeDeps): Promise<RouteResult> {
  const handle = deps.handle()
  try {
    scanMentions(router, { ...mentionDeps, handle: () => handle, now: deps.now })
  } catch {}
  const sessions = deps.sessions()
  if (!sessions.length) return { routed: 0, picked: 0, targets: [] }
  const rows = claimUnrouted(router, deps, handle, sessions)
  if (!rows.length) return { routed: 0, picked: 0, targets: [] }
  const focus = sessions.length > 1 ? await deps.focus().catch(() => null) : null
  const groups = new Map<string, MentionRow[]>()
  for (const row of rows) groups.set(chatKeyOfRow(row), [...(groups.get(chatKeyOfRow(row)) ?? []), row])
  let picked = 0
  const targets: string[] = []
  for (const [chatKey, group] of groups) {
    const chatTarget = getState<ChatRoute>(ROUTE_SCOPE, `${ROUTE_CHAT_PREFIX}${chatKey}`, {}, handle)?.body.target ?? null
    const choice = chooseSession(sessions, focus, chatTarget)
    if (!choice) {
      for (const row of group) deleteState(ROUTE_SCOPE, row.messageKey, handle)
      continue
    }
    let target = choice.session
    let by = choice.by
    if (deps.mode() === 'ask' && sessions.length > 1) {
      const ordered = [target, ...sessions.filter((s) => s.reader !== target.reader).sort((a, b) => lastActive(b) - lastActive(a))]
      const note = (s: LiveSession) => (s.reader === target.reader && by === 'focus' ? '  (in focus)' : s.reader === chatTarget ? '  (has this chat)' : '')
      const id = await deps.pick({ title: '@log: which session takes this?', body: pickBody(group), options: ordered.map((s) => ({ id: s.reader, label: `${sessionLabel(s)}${note(s)}` })), fallback: target.reader, seconds: deps.seconds() })
      const chosen = sessions.find((s) => s.reader === id)
      if (chosen && chosen.reader !== target.reader) {
        target = chosen
        by = 'picked'
      } else if (chosen) by = by === 'focus' ? 'focus' : 'picked'
      picked++
    }
    const now = deps.now()
    const at = new Date(now).toISOString()
    for (const row of group) putState(ROUTE_SCOPE, row.messageKey, { state: 'routed', router, at, target: target.reader, harness: target.harness, by } satisfies MentionRoute, now, handle)
    putState(ROUTE_SCOPE, `${ROUTE_CHAT_PREFIX}${chatKey}`, { target: target.reader, at } satisfies ChatRoute, now, handle)
    targets.push(target.reader)
  }
  return { routed: rows.length, picked, targets }
}
