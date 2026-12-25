import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addAlertRow, db } from '../../../inbox/store/index'
import { claimState, deleteState, getState, putState } from '../../../storage/state/index'
import { mayBePaidFor, queuedNotes, wordsReady } from '../client'
import { BEAT_KEY, BEAT_STALE_MS, CHECK_EVERY_MS, CHECK_KEY, OVERDUE_MS, STUCK_ALERT_EVERY_MS, STUCK_KEY, VOICE_SCOPE } from '../types'
import type { QueuedNote, VoiceBeat } from '../types'
import { audioLocator } from './files'
import { noteRecords, voicePause, voiceSettings } from './records'

const END_KEY = 'last'
const CRASH_FRESH_MS = 3_600_000
const RUN_STARTS = 'media describer: loading the vision model'
const CRASH_REASON = /(?:error|panic|full|locked|could not|cannot|exception)[^\n]*/i

export interface DescriberEnd {
  reason: string
}

export function noteDescriberEnd(reason: string | null, now: number = Date.now()): void {
  if (reason === null) deleteState('describerEnd', END_KEY, db())
  else putState('describerEnd', END_KEY, { reason: reason.slice(0, 200) } satisfies DescriberEnd, now, db())
}

function lastLoggedReason(dir: string): string | null {
  const path = join(dir, 'watch.log')
  if (!existsSync(path)) return null
  const logged = readFileSync(path, 'utf8').slice(-40_000)
  const lines = logged.slice(Math.max(0, logged.lastIndexOf(RUN_STARTS))).split('\n').filter((line) => !/media describer: #|voice notes: /.test(line)).reverse()
  return lines.map((line) => CRASH_REASON.exec(line)?.[0]).find(Boolean)?.slice(0, 200) ?? null
}

export function tellDescriberCrash(dir: string, now: number = Date.now()): boolean {
  const owner = db().prepare("SELECT status, heartbeat FROM owners WHERE platform = 'model' AND account = 'describer'").get() as { status: string; heartbeat: string } | null
  const ended = getState<DescriberEnd>('describerEnd', END_KEY, {}, db())
  const died = !!owner && owner.status !== 'stopped' && now - Date.parse(owner.heartbeat) < CRASH_FRESH_MS
  const reason = ended && now - ended.updatedAt < CRASH_FRESH_MS ? ended.body.reason : died ? lastLoggedReason(dir) ?? 'it ended without saying why' : null
  if (!reason) return false
  noteDescriberEnd(null, now)
  if (!claimState('describerEnd', 'told', {}, CRASH_FRESH_MS, now, db())) return false
  addAlertRow({ platform: 'model', account: 'describer', kind: 'describerCrashed', detail: `the process that turns voice notes, pictures and videos into words stopped by itself (${reason}); it was started again and goes on with what was waiting` }, new Date(now))
  return true
}

export function overdueNotes(now: number = Date.now(), locate: (note: QueuedNote) => string | null = audioLocator()): QueuedNote[] {
  const settings = voiceSettings()
  const records = noteRecords()
  return queuedNotes().filter((note) => {
    if (now - note.receivedAtMs < OVERDUE_MS) return false
    const record = records.get(note.key)
    if (record) return record.state !== 'failed' && now - record.nextAt > OVERDUE_MS
    if (wordsReady(note)) return !!settings && now - settings.startedAt > OVERDUE_MS
    if (!settings || now - settings.startedAt < OVERDUE_MS || !mayBePaidFor(note, settings)) return false
    return locate(note) !== null
  })
}

export function checkVoiceQueue(now: number = Date.now()): string | null {
  if (process.env.LOG_INBOX_POLL === 'off') return null
  if (!claimState(VOICE_SCOPE, CHECK_KEY, {}, CHECK_EVERY_MS, now, db())) return null
  const owner = db().prepare("SELECT pid, status, startedAt FROM owners WHERE platform = 'model' AND account = 'describer'").get() as { pid: number; status: string; startedAt: string } | null
  const beat = getState<VoiceBeat>(VOICE_SCOPE, BEAT_KEY, {}, db())
  const quiet = !beat || now - beat.updatedAt > BEAT_STALE_MS
  const running = !!owner && owner.status !== 'stopped'
  if (running && now - Date.parse(owner.startedAt) < BEAT_STALE_MS) return null
  const overdue = overdueNotes(now)
  const settings = voiceSettings()
  const waiting = settings ? `${overdue.length} voice note(s) wait to be turned into words` : `${queuedNotes().length} message(s) still show a voice note without its words`
  let detail: string | null = null
  if (quiet && !running) detail = `the process that transcribes voice notes isn't running; ${waiting}`
  else if (quiet) detail = `pid ${owner!.pid} runs the media describer but has not worked on voice notes for ${beat ? `${Math.round((now - beat.updatedAt) / 60_000)} min` : 'as long as it has run'}: it is stuck, or an older log started it; ${waiting}`
  else if (overdue.length && !voicePause()) detail = `${waiting} for over ${OVERDUE_MS / 60_000} min although the describer runs (pid ${owner?.pid ?? '?'})`
  if (!detail || !claimState(VOICE_SCOPE, STUCK_KEY, {}, STUCK_ALERT_EVERY_MS, now, db())) return null
  addAlertRow({ platform: 'model', account: 'describer', kind: 'voiceNotesStuck', detail: `${detail}; \`media status\` shows each platform` }, new Date(now))
  return detail
}
