import type { Database } from 'bun:sqlite'
import { addAlertRow, db, immediate } from '../../../inbox/store/index'
import { deleteState, getState, listState, putState } from '../../../storage/state/index'
import { MAX_ATTEMPTS, PAUSE_KEY, PAUSE_MS, RETRY_AFTER_MS, SETTINGS_KEY, VOICE_NOTE_SCOPE, VOICE_SCOPE } from '../types'
import type { NoteRecord, QueuedNote, VoiceNoteFailure, VoicePause, VoiceSettings } from '../types'

const ERROR_LIMIT = 300

export function voiceSettings(handle: Database = db()): VoiceSettings | null {
  return getState<VoiceSettings>(VOICE_SCOPE, SETTINGS_KEY, {}, handle)?.body ?? null
}

export function startVoiceSettings(now: number): VoiceSettings {
  return immediate((handle) => {
    const kept = voiceSettings(handle)
    if (kept) return kept
    const settings: VoiceSettings = { startedAt: now, catchUpThrough: 0 }
    putState(VOICE_SCOPE, SETTINGS_KEY, settings, now, handle)
    return settings
  })
}

export function approveCatchUp(now: number = Date.now()): VoiceSettings {
  startVoiceSettings(now)
  return immediate((handle) => {
    const settings: VoiceSettings = { ...voiceSettings(handle)!, catchUpThrough: now }
    putState(VOICE_SCOPE, SETTINGS_KEY, settings, now, handle)
    return settings
  })
}

export function noteRecord(key: string): NoteRecord | null {
  return getState<NoteRecord>(VOICE_NOTE_SCOPE, key, {}, db())?.body ?? null
}

export function noteRecords(): Map<string, NoteRecord> {
  return new Map(listState<NoteRecord>(VOICE_NOTE_SCOPE, db()).map((entry) => [entry.key, entry.body]))
}

export function forgetNote(key: string): void {
  deleteState(VOICE_NOTE_SCOPE, key, db())
}

export function startAttempt(key: string, now: number): number {
  return immediate((handle) => {
    const attempts = (getState<NoteRecord>(VOICE_NOTE_SCOPE, key, {}, handle)?.body.attempts ?? 0) + 1
    const record: NoteRecord = { state: 'transcribing', attempts, nextAt: now, code: null, error: null }
    putState(VOICE_NOTE_SCOPE, key, record, now, handle)
    return attempts
  })
}

export function giveBackAttempt(key: string, now: number): void {
  immediate((handle) => {
    const record = getState<NoteRecord>(VOICE_NOTE_SCOPE, key, {}, handle)?.body
    if (!record || record.attempts <= 1) deleteState(VOICE_NOTE_SCOPE, key, handle)
    else putState(VOICE_NOTE_SCOPE, key, { ...record, state: 'retryLater', attempts: record.attempts - 1, nextAt: now } satisfies NoteRecord, now, handle)
  })
}

export function putOff(note: QueuedNote, code: VoiceNoteFailure, error: string, now: number): 'retryLater' | 'failed' {
  return immediate((handle) => {
    const before = getState<NoteRecord>(VOICE_NOTE_SCOPE, note.key, {}, handle)?.body
    const attempts = (before?.attempts ?? 0) + (before?.state === 'transcribing' ? 0 : 1)
    const state = attempts >= MAX_ATTEMPTS ? 'failed' : 'retryLater'
    const record: NoteRecord = { state, attempts, nextAt: state === 'failed' ? 0 : now + (RETRY_AFTER_MS[attempts - 1] ?? RETRY_AFTER_MS[RETRY_AFTER_MS.length - 1]), code, error: error.slice(0, ERROR_LIMIT) }
    putState(VOICE_NOTE_SCOPE, note.key, record, now, handle)
    if (state === 'failed') addAlertRow({ platform: note.platform, account: note.account, kind: 'voiceNoteFailed', detail: `a voice note couldn't be transcribed in ${attempts} tries (${code}: ${record.error}), so it stays a voice note; \`transcribe catchUp --retryFailed\` tries it again` }, new Date(now), handle)
    return state
  })
}

export function retryFailed(): number {
  return immediate((handle) => {
    const failed = listState<NoteRecord>(VOICE_NOTE_SCOPE, handle).filter((entry) => entry.body.state === 'failed')
    for (const entry of failed) deleteState(VOICE_NOTE_SCOPE, entry.key, handle)
    if (failed.length) deleteState(VOICE_SCOPE, PAUSE_KEY, handle)
    return failed.length
  })
}

export function voicePause(): VoicePause | null {
  return getState<VoicePause>(VOICE_SCOPE, PAUSE_KEY, {}, db())?.body ?? null
}

export function pauseTranscription(cause: { code: string; status: number; error: string }, now: number): VoicePause {
  return immediate((handle) => {
    const earlier = getState<VoicePause>(VOICE_SCOPE, PAUSE_KEY, {}, handle)?.body
    const pause: VoicePause = { ...cause, error: cause.error.slice(0, ERROR_LIMIT), since: earlier?.since ?? now, until: now + PAUSE_MS }
    putState(VOICE_SCOPE, PAUSE_KEY, pause, now, handle)
    if (!earlier) addAlertRow({ platform: 'model', account: 'describer', kind: 'transcriptionPaused', detail: `AssemblyAI is refusing voice notes (${pause.code}${pause.status ? `, HTTP ${pause.status}` : ''}: ${pause.error}), so new voice notes stay as voice notes; one is tried again every ${Math.round(PAUSE_MS / 60_000)} min and the rest follow once it works` }, new Date(now), handle)
    return pause
  })
}

export function endPause(): void {
  deleteState(VOICE_SCOPE, PAUSE_KEY, db())
}
