import type { AssemblyAiClient, TranscribeFailureCode } from '../voiceNotes/types'

export const VOICE_SCOPE = 'voiceNotes'
export const VOICE_NOTE_SCOPE = 'voiceNoteQueue'
export const SETTINGS_KEY = 'settings'
export const PAUSE_KEY = 'pause'
export const BEAT_KEY = 'beat'
export const CHECK_KEY = 'checked'
export const STUCK_KEY = 'stuckAlert'

export const MAX_ATTEMPTS = 5
export const RETRY_AFTER_MS: readonly number[] = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000]
export const PAUSE_MS = 30 * 60_000
export const PAUSING_STATUSES: readonly number[] = [401, 402, 403, 429]
export const LOOK_EVERY_MS = 2_000
export const BUSY_LOOK_MS = 250
export const STOP_WAIT_MS = 10_000
export const FULL_LOOK_EVERY_MS = 60_000
export const OVERDUE_MS = 15 * 60_000
export const BEAT_STALE_MS = 3 * 60_000
export const CHECK_EVERY_MS = 5 * 60_000
export const STUCK_ALERT_EVERY_MS = 3_600_000
export const LATE_ARRIVAL_MS = 7 * 86_400_000
export const DOLLARS_PER_HOUR = 0.21

export const VOICE_NOTE_STATES = ['queued', 'transcribing', 'retryLater', 'failed', 'waitingForFile', 'heldForApproval'] as const
export type VoiceNoteState = (typeof VOICE_NOTE_STATES)[number]

export type VoiceNoteEnd = 'done' | 'retryLater' | 'failed' | 'waitingForFile' | 'heldForApproval' | 'paused'

export type VoiceNoteFailure = TranscribeFailureCode | 'voiceNoteNotSaved'

export interface QueuedNote {
  key: string
  seq: number
  messageKey: string
  chatId: string
  platform: string
  account: string
  conversationId: string
  messageId: string
  name: string
  fromOwner: boolean
  sentAtMs: number
  receivedAtMs: number
}

export interface NoteRecord {
  state: 'transcribing' | 'retryLater' | 'failed'
  attempts: number
  nextAt: number
  code: VoiceNoteFailure | null
  error: string | null
}

export interface VoiceSettings {
  startedAt: number
  catchUpThrough: number
}

export interface VoicePause {
  until: number
  code: string
  status: number
  error: string
  since: number
}

export interface VoiceBeat {
  pid: number
  done: number
}

export interface VoiceQueueDeps {
  client: () => AssemblyAiClient
  locate?: (note: QueuedNote) => string | null
  now?: () => number
  log?: (line: string) => void
  root?: string
}

export interface VoiceQueueRow {
  platform: string
  counts: Partial<Record<VoiceNoteState, number>>
  oldestQueuedAt: number | null
}

export interface VoiceQueueStatus {
  rows: VoiceQueueRow[]
  pause: VoicePause | null
  settings: VoiceSettings | null
  beat: (VoiceBeat & { at: number }) | null
  failures: { platform: string; code: string; notes: number }[]
}
