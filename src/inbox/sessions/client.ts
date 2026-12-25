import type { Database } from 'bun:sqlite'
import { basename } from 'node:path'
import { db } from '../store/index'
import { processAlive } from '../watch/index'
import { deleteState, getState, listState, putState } from '../../storage/state/index'
import { PUSH_MONITOR_TIMEOUT_MS, PUSH_REARM_ASK_MS, SESSION_PIDS, SESSION_PROMPT_LIVE_MS, SESSION_PUSH_LIVE_MS, SESSION_SAID_CHARS, SESSION_SCOPE } from './types'
import type { LiveSession, PidAlive, PushState, SessionNote } from './types'

export function noteSession(note: SessionNote, now: number = Date.now(), handle: Database = db(), alive: PidAlive = processAlive): LiveSession | null {
  if (!note.reader) return null
  const prior = getState<LiveSession>(SESSION_SCOPE, note.reader, {}, handle)?.body
  const iso = new Date(now).toISOString()
  const pids = [...new Set([...(note.pid && note.pid > 0 ? [note.pid] : []), ...(prior?.pids ?? [])])].filter(alive).slice(0, SESSION_PIDS)
  const said = note.said?.replace(/\s+/g, ' ').trim().slice(0, SESSION_SAID_CHARS)
  const session: LiveSession = {
    reader: note.reader,
    harness: note.harness || prior?.harness || 'unknown',
    pids,
    ...(note.push && note.pid ? { pushPid: note.pid, pushAt: iso } : prior?.pushPid ? { pushPid: prior.pushPid, ...(prior.pushAt ? { pushAt: prior.pushAt } : {}) } : {}),
    ...(!note.push && prior?.pushEndedAt ? { pushEndedAt: prior.pushEndedAt } : {}),
    ...(!note.push && prior?.rearmAskedAt ? { rearmAskedAt: prior.rearmAskedAt } : {}),
    ...(note.cwd || prior?.cwd ? { cwd: note.cwd || prior?.cwd } : {}),
    ...(said ? { said, promptAt: iso } : prior?.said ? { said: prior.said, ...(prior.promptAt ? { promptAt: prior.promptAt } : {}) } : {}),
    seenAt: iso,
  }
  putState(SESSION_SCOPE, note.reader, session, now, handle)
  return session
}

export function sessionPushes(session: LiveSession, now: number = Date.now(), alive: PidAlive = processAlive): boolean {
  if (!session.pushPid || !alive(session.pushPid)) return false
  const at = session.pushAt ? Date.parse(session.pushAt) : 0
  return now - at < SESSION_PUSH_LIVE_MS
}

export function sessionLive(session: LiveSession, now: number = Date.now(), alive: PidAlive = processAlive): boolean {
  if (sessionPushes(session, now, alive)) return true
  const at = session.promptAt ? Date.parse(session.promptAt) : Date.parse(session.seenAt)
  return Number.isFinite(at) && now - at < SESSION_PROMPT_LIVE_MS
}

export function liveSessions(now: number = Date.now(), handle: Database = db(), alive: PidAlive = processAlive): LiveSession[] {
  const out: LiveSession[] = []
  for (const entry of listState<LiveSession>(SESSION_SCOPE, handle)) {
    if (sessionLive(entry.body, now, alive)) out.push(entry.body)
    else if (now - entry.updatedAt > SESSION_PROMPT_LIVE_MS) deleteState(SESSION_SCOPE, entry.key, handle)
  }
  return out.sort((a, b) => lastActive(b) - lastActive(a))
}

export function lastActive(session: LiveSession): number {
  const at = Date.parse(session.promptAt ?? session.seenAt)
  return Number.isFinite(at) ? at : 0
}

export function sessionLabel(session: LiveSession): string {
  const where = session.cwd ? basename(session.cwd.replace(/[\\/]+$/, '')) : ''
  const name = HARNESS_NAMES[session.harness] ?? session.harness
  return [name, where, session.said ? `"${session.said}"` : ''].filter(Boolean).join(' · ')
}

export function sessionOfHook(raw: string, host: string, pid?: number): SessionNote | null {
  try {
    const input = JSON.parse(raw || '{}') as { session_id?: string; agent_id?: string; cwd?: string; prompt?: string; hook_event_name?: string }
    if (!input.session_id || input.agent_id) return null
    const reader = input.session_id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
    return { reader, harness: host, ...(pid ? { pid } : {}), ...(input.cwd ? { cwd: input.cwd } : {}), ...(typeof input.prompt === 'string' && input.prompt.trim() ? { said: input.prompt } : {}) }
  } catch {
    return null
  }
}

export function noteHookSession(raw: string, host: string, pid?: number): void {
  try {
    const note = sessionOfHook(raw, host, pid)
    if (note) noteSession(note)
  } catch {}
}

const HARNESS_NAMES: Record<string, string> = {
  claudeCode: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor',
  hermes: 'Hermes',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
}

export function pushStateOf(session: LiveSession | null, now: number = Date.now(), alive: PidAlive = processAlive): PushState {
  if (!session) return 'never'
  if (sessionPushes(session, now, alive)) return 'pushing'
  const ended = session.pushEndedAt ? Date.parse(session.pushEndedAt) : NaN
  if (Number.isFinite(ended) && now - ended < SESSION_PUSH_LIVE_MS) return 'rearming'
  return session.pushPid ? 'down' : 'never'
}

export function sessionOf(reader: string, handle: Database = db()): LiveSession | null {
  return getState<LiveSession>(SESSION_SCOPE, reader, {}, handle)?.body ?? null
}

function patchSession(reader: string, patch: Partial<LiveSession>, now: number, handle: Database): void {
  const prior = sessionOf(reader, handle)
  if (prior) putState(SESSION_SCOPE, reader, { ...prior, ...patch }, now, handle)
}

export function notePushEnded(reader: string, now: number = Date.now(), handle: Database = db()): void {
  patchSession(reader, { pushEndedAt: new Date(now).toISOString() }, now, handle)
}

export function rearmAskDue(session: LiveSession, now: number = Date.now()): boolean {
  const asked = session.rearmAskedAt ? Date.parse(session.rearmAskedAt) : NaN
  return !Number.isFinite(asked) || now - asked >= PUSH_REARM_ASK_MS
}

export function noteRearmAsked(reader: string, now: number = Date.now(), handle: Database = db()): void {
  patchSession(reader, { rearmAskedAt: new Date(now).toISOString() }, now, handle)
}

export function pushCommandOf(reader: string, host: string, repo: string): string {
  return `cd ${repo.replace(/\\/g, '/')} && bun scripts/hooks/push.ts --host ${host} --reader ${reader} 2>&1`
}

export function rearmText(state: PushState, reader: string, host: string, repo: string): string {
  const why = state === 'never' ? 'this session has no push watch yet, so @log mentions and new messages wait for your next prompt' : state === 'rearming' ? 'this session\'s push watch ended on schedule before the harness cap' : 'this session\'s push watch stopped, so @log mentions and new messages are not reaching it'
  return `>>> PUSH WATCH ${state.toUpperCase()}: ${why}. Start it now, before anything else, and again whenever it ends:\n  Monitor { description: "log push into this session (@log mentions and new messages)", timeout_ms: ${PUSH_MONITOR_TIMEOUT_MS}, command: "${pushCommandOf(reader, host, repo)}" }`
}

export function pushNoteOf(event: string, raw: string, host: string, repo: string, now: number = Date.now(), handle: Database = db()): string {
  if (host !== 'claudeCode') return ''
  try {
    const input = JSON.parse(raw || '{}') as { session_id?: string; agent_id?: string; stop_hook_active?: boolean }
    if (!input.session_id || input.agent_id) return ''
    const reader = input.session_id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80)
    const session = sessionOf(reader, handle)
    const state = pushStateOf(session, now)
    if (state === 'pushing') return ''
    if (event === 'Stop') {
      if (state === 'never' || input.stop_hook_active || !session || !rearmAskDue(session, now)) return ''
      noteRearmAsked(reader, now, handle)
    }
    return rearmText(state, reader, host, repo)
  } catch {
    return ''
  }
}
