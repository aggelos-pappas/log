import type { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { db, immediate } from '../../inbox/store/index'
import { refreshInIndex } from '../../indexPass/helpers/refresh'
import { insertEventRow, messageEditedEvent } from '../../storage/platform/index'
import { derivedEventId } from '../../storage/platform/helpers/time'
import { listState } from '../../storage/state/index'
import { hashOf } from '../voiceNotes/client'
import { linkKey, linkMessages, readTranscript, transcriptOf, withTranscripts } from '../voiceNotes/helpers/store'
import { audioNamesIn } from '../voiceNotes/helpers/notes'
import { noteRecords, voicePause, voiceSettings } from './helpers/records'
import { audioLocator } from './helpers/files'
import { BEAT_KEY, DOLLARS_PER_HOUR, LATE_ARRIVAL_MS, VOICE_SCOPE } from './types'
import type { NoteRecord, QueuedNote, VoiceBeat, VoiceNoteState, VoiceQueueRow, VoiceQueueStatus, VoiceSettings } from './types'

interface MarkedRow {
  seq: number
  messageKey: string
  chatId: string
  platformMessageId: string | null
  fromOwner: number
  sentAt: string
  sentAtMs: number | null
  receivedAt: string
  receivedAtMs: number | null
  text: string
  platform: string
  account: string
  conversationId: string
}

const msFrom = (ms: number | null, iso: string): number => ms ?? (Date.parse(iso) || 0)

export function queuedNotes(afterSeq = 0, handle: Database = db()): QueuedNote[] {
  const rows = handle.prepare("SELECT m.seq, m.messageKey, m.chatId, m.platformMessageId, m.fromOwner, m.sentAt, m.sentAtMs, m.receivedAt, m.receivedAtMs, m.text, c.platform, c.account, c.conversationId FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE m.seq > ? AND instr(m.text, '(audio: ') > 0 ORDER BY m.seq DESC").all(afterSeq) as MarkedRow[]
  return rows.flatMap((row) => {
    const messageId = row.platformMessageId ?? row.messageKey
    return [...new Set(audioNamesIn(row.text))].map((name): QueuedNote => ({
      key: linkKey({ platform: row.platform, account: row.account, messageId, name }),
      seq: row.seq,
      messageKey: row.messageKey,
      chatId: row.chatId,
      platform: row.platform,
      account: row.account,
      conversationId: row.conversationId,
      messageId,
      name,
      fromOwner: row.fromOwner === 1,
      sentAtMs: msFrom(row.sentAtMs, row.sentAt),
      receivedAtMs: msFrom(row.receivedAtMs, row.receivedAt),
    }))
  })
}

export function newestSeq(handle: Database = db()): number {
  return (handle.prepare('SELECT COALESCE(MAX(seq), 0) AS seq FROM messages').get() as { seq: number }).seq
}

export function mayBePaidFor(note: Pick<QueuedNote, 'sentAtMs' | 'receivedAtMs'>, settings: VoiceSettings): boolean {
  if (note.receivedAtMs < settings.catchUpThrough) return true
  return note.receivedAtMs >= settings.startedAt && note.sentAtMs >= settings.startedAt - LATE_ARRIVAL_MS
}

export function isDue(record: NoteRecord | null, now: number): boolean {
  return !record || (record.state !== 'failed' && record.nextAt <= now)
}

export function wordsReady(note: QueuedNote, root?: string): boolean {
  return transcriptOf(note, root) !== null
}

export function saveWords(note: QueuedNote, hash: string | null, now: number, root?: string): 'saved' | 'gone' {
  if (hash) linkMessages([{ link: note, hash }], root)
  return immediate((handle) => {
    const row = handle.prepare('SELECT text FROM messages WHERE messageKey = ?').get(note.messageKey) as { text: string } | null
    if (!row) return 'gone'
    const text = withTranscripts(row.text, (name) => transcriptOf({ ...note, name }, root))
    if (text === row.text) return 'gone'
    const at = new Date(now).toISOString()
    const edit = messageEditedEvent(note, note.messageKey, text, at)
    if (!insertEventRow(handle, edit)) insertEventRow(handle, { ...edit, eventId: derivedEventId('messageEdited', [note.messageKey, text, at]) })
    refreshInIndex(handle, note.chatId, now)
    return 'saved'
  })
}

export function keptHash(path: string, root?: string): string | null {
  const hash = hashOf(new Uint8Array(readFileSync(path)))
  return readTranscript(hash, root) ? hash : null
}

export function stateOfNote(note: QueuedNote, record: NoteRecord | null, hasFile: () => boolean, settings: VoiceSettings | null): VoiceNoteState {
  if (record) return record.state
  if (wordsReady(note)) return 'queued'
  if (!hasFile()) return 'waitingForFile'
  return settings && !mayBePaidFor(note, settings) ? 'heldForApproval' : 'queued'
}

export function voiceQueueStatus(): VoiceQueueStatus {
  const locate = audioLocator()
  const settings = voiceSettings()
  const records = noteRecords()
  const rows = new Map<string, VoiceQueueRow>()
  const failures = new Map<string, { platform: string; code: string; notes: number }>()
  for (const note of queuedNotes()) {
    const record = records.get(note.key) ?? null
    const state = stateOfNote(note, record, () => locate(note) !== null, settings)
    const row = rows.get(note.platform) ?? { platform: note.platform, counts: {}, oldestQueuedAt: null }
    row.counts[state] = (row.counts[state] ?? 0) + 1
    if (state === 'queued') row.oldestQueuedAt = Math.min(row.oldestQueuedAt ?? note.receivedAtMs, note.receivedAtMs)
    rows.set(note.platform, row)
    if (state === 'failed' || state === 'retryLater') {
      const code = record?.code ?? 'transcriptionFailed'
      const key = `${note.platform}:${code}`
      failures.set(key, { platform: note.platform, code, notes: (failures.get(key)?.notes ?? 0) + 1 })
    }
  }
  const beat = listState<VoiceBeat>(VOICE_SCOPE, db()).find((entry) => entry.key === BEAT_KEY)
  return { rows: [...rows.values()].sort((a, b) => a.platform.localeCompare(b.platform)), pause: voicePause(), settings, beat: beat ? { ...beat.body, at: beat.updatedAt } : null, failures: [...failures.values()] }
}

export interface CatchUpEstimate {
  platform: string
  notes: number
  seconds: number
  unknownLength: number
}

export function catchUpEstimate(secondsOf: (path: string) => number | null): CatchUpEstimate[] {
  const locate = audioLocator()
  const settings = voiceSettings()
  const records = noteRecords()
  const out = new Map<string, CatchUpEstimate>()
  const counted = new Set<string>()
  for (const note of queuedNotes()) {
    if (settings && mayBePaidFor(note, settings)) continue
    if (records.has(note.key) || wordsReady(note)) continue
    const path = locate(note)
    if (!path) continue
    const hash = hashOf(new Uint8Array(readFileSync(path)))
    if (counted.has(hash) || readTranscript(hash)) continue
    counted.add(hash)
    const row = out.get(note.platform) ?? { platform: note.platform, notes: 0, seconds: 0, unknownLength: 0 }
    const seconds = secondsOf(path)
    row.notes++
    row.seconds += seconds ?? 0
    if (seconds === null) row.unknownLength++
    out.set(note.platform, row)
  }
  return [...out.values()]
}

export const dollarsFor = (seconds: number): number => (seconds / 3600) * DOLLARS_PER_HOUR
