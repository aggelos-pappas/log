import { assign, createActor, fromPromise, setup } from 'xstate'
import { db } from '../../inbox/store/index'
import { putState } from '../../storage/state/index'
import { transcribeFile } from '../voiceNotes/helpers/store'
import { TRANSCRIBE_AT_ONCE } from '../voiceNotes/types'
import type { TranscribeAnswer } from '../voiceNotes/types'
import { isDue, keptHash, mayBePaidFor, newestSeq, queuedNotes, saveWords, wordsReady } from './client'
import { audioLocator } from './helpers/files'
import { endPause, forgetNote, giveBackAttempt, noteRecord, noteRecords, pauseTranscription, putOff, startAttempt, startVoiceSettings, voicePause, voiceSettings } from './helpers/records'
import { BEAT_KEY, BUSY_LOOK_MS, FULL_LOOK_EVERY_MS, LOOK_EVERY_MS, MAX_ATTEMPTS, PAUSING_STATUSES, STOP_WAIT_MS, VOICE_SCOPE } from './types'
import type { QueuedNote, VoiceBeat, VoiceNoteEnd, VoiceNoteFailure, VoiceQueueDeps } from './types'

type Looked = { next: 'save'; hash: string | null } | { next: 'transcribe'; path: string } | { next: 'waitingForFile' } | { next: 'heldForApproval' } | { next: 'paused' }

interface NoteInput {
  note: QueuedNote
  deps: Required<Pick<VoiceQueueDeps, 'client' | 'locate' | 'now'>> & Pick<VoiceQueueDeps, 'root'>
}

interface NoteContext extends NoteInput {
  path: string | null
  hash: string | null
  answer: TranscribeAnswer | null
  code: VoiceNoteFailure
  error: string
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const pausing = (answer: TranscribeAnswer | null): boolean => !!answer && !answer.ok && (answer.code === 'assemblyAiKeyMissing' || PAUSING_STATUSES.includes(answer.status))

async function look({ note, deps }: NoteInput): Promise<Looked> {
  if (wordsReady(note, deps.root)) return { next: 'save', hash: null }
  const path = deps.locate(note)
  if (!path) return { next: 'waitingForFile' }
  const hash = keptHash(path, deps.root)
  if (hash) return { next: 'save', hash }
  const settings = voiceSettings()
  if (!settings || !mayBePaidFor(note, settings)) return { next: 'heldForApproval' }
  const pause = voicePause()
  return pause && pause.until > deps.now() ? { next: 'paused' } : { next: 'transcribe', path }
}

async function hear(context: NoteContext): Promise<TranscribeAnswer> {
  const { note, deps } = context
  const before = noteRecord(note.key)
  if (before && before.attempts >= MAX_ATTEMPTS) return { ok: false, code: 'transcriptionFailed', status: 0, error: before.error ?? 'the process stopped in the middle of every try' }
  startAttempt(note.key, deps.now())
  return transcribeFile(context.path!, note.name, deps.client(), deps.root)
}

export const voiceNoteMachine = setup({
  types: { context: {} as NoteContext, input: {} as NoteInput },
  actors: {
    look: fromPromise<Looked, NoteInput>(({ input }) => look(input)),
    hear: fromPromise<TranscribeAnswer, NoteContext>(({ input }) => hear(input)),
    save: fromPromise<void, NoteContext>(async ({ input }) => {
      saveWords(input.note, input.hash, input.deps.now(), input.deps.root)
      forgetNote(input.note.key)
      if (input.answer?.ok && !input.answer.cached) endPause()
    }),
    pause: fromPromise<void, NoteContext>(async ({ input }) => {
      if (input.answer && !input.answer.ok) pauseTranscription(input.answer, input.deps.now())
      giveBackAttempt(input.note.key, input.deps.now())
    }),
    putOff: fromPromise<'retryLater' | 'failed', NoteContext>(async ({ input }) => putOff(input.note, input.code, input.error, input.deps.now())),
  },
}).createMachine({
  id: 'voiceNote',
  context: ({ input }) => ({ ...input, path: null, hash: null, answer: null, code: 'transcriptionFailed', error: '' }),
  initial: 'looking',
  states: {
    looking: {
      invoke: {
        src: 'look',
        input: ({ context }) => context,
        onDone: [
          { guard: ({ event }) => event.output.next === 'save', target: 'saving', actions: assign({ hash: ({ event }) => (event.output.next === 'save' ? event.output.hash : null) }) },
          { guard: ({ event }) => event.output.next === 'transcribe', target: 'transcribing', actions: assign({ path: ({ event }) => (event.output.next === 'transcribe' ? event.output.path : null) }) },
          { guard: ({ event }) => event.output.next === 'waitingForFile', target: 'waitingForFile' },
          { guard: ({ event }) => event.output.next === 'paused', target: 'paused' },
          { target: 'heldForApproval' },
        ],
        onError: { target: 'puttingOff', actions: assign({ error: ({ event }) => messageOf(event.error) }) },
      },
    },
    transcribing: {
      invoke: {
        src: 'hear',
        input: ({ context }) => context,
        onDone: [
          { guard: ({ event }) => event.output.ok, target: 'saving', actions: assign({ answer: ({ event }) => event.output, hash: ({ event }) => (event.output.ok ? event.output.transcript.hash : null) }) },
          { guard: ({ event }) => pausing(event.output), target: 'pausing', actions: assign({ answer: ({ event }) => event.output }) },
          { target: 'puttingOff', actions: assign({ answer: ({ event }) => event.output, code: ({ event }) => (event.output.ok ? 'transcriptionFailed' : event.output.code), error: ({ event }) => (event.output.ok ? '' : event.output.error) }) },
        ],
        onError: { target: 'puttingOff', actions: assign({ error: ({ event }) => messageOf(event.error) }) },
      },
    },
    saving: {
      invoke: { src: 'save', input: ({ context }) => context, onDone: 'done', onError: { target: 'puttingOff', actions: assign({ code: 'voiceNoteNotSaved', error: ({ event }) => messageOf(event.error) }) } },
    },
    pausing: { invoke: { src: 'pause', input: ({ context }) => context, onDone: 'paused', onError: 'paused' } },
    puttingOff: {
      invoke: { src: 'putOff', input: ({ context }) => context, onDone: [{ guard: ({ event }) => event.output === 'failed', target: 'failed' }, { target: 'retryLater' }], onError: 'retryLater' },
    },
    done: { type: 'final' },
    retryLater: { type: 'final' },
    failed: { type: 'final' },
    waitingForFile: { type: 'final' },
    heldForApproval: { type: 'final' },
    paused: { type: 'final' },
  },
})

export function runVoiceNote(input: NoteInput): Promise<VoiceNoteEnd> {
  return new Promise((resolve) => {
    const actor = createActor(voiceNoteMachine, { input })
    actor.subscribe({ complete: () => resolve(actor.getSnapshot().value as VoiceNoteEnd) })
    actor.start()
  })
}

export interface VoiceQueueWorker {
  pass: () => { started: number; running: number; waiting: number }
  settled: () => Promise<void>
  done: () => number
  ends: () => Partial<Record<VoiceNoteEnd, number>>
}

const WAIT_FLOOR_MS = 5_000
const WAIT_CEILING_MS = 10 * 60_000

export function voiceQueueWorker(options: VoiceQueueDeps): VoiceQueueWorker {
  const now = options.now ?? Date.now
  const deps: NoteInput['deps'] = { client: options.client, locate: options.locate ?? audioLocator(now), now, ...(options.root ? { root: options.root } : {}) }
  const log = options.log ?? (() => undefined)
  const lookAgainAt = new Map<string, number>()
  const running = new Map<string, Promise<void>>()
  const ends: Partial<Record<VoiceNoteEnd, number>> = {}
  let known: QueuedNote[] = []
  let throughSeq = 0
  let fullLookAt = 0
  const refresh = () => {
    const newest = newestSeq()
    if (fullLookAt === 0 || now() - fullLookAt >= FULL_LOOK_EVERY_MS) {
      known = queuedNotes()
      fullLookAt = now()
      const keys = new Set(known.map((n) => n.key))
      for (const key of lookAgainAt.keys()) if (!keys.has(key)) lookAgainAt.delete(key)
    } else if (newest > throughSeq) known = [...queuedNotes(throughSeq), ...known]
    throughSeq = newest
  }
  const settle = (note: QueuedNote, end: VoiceNoteEnd) => {
    ends[end] = (ends[end] ?? 0) + 1
    if (end === 'done') {
      known = known.filter((n) => n.key !== note.key || n.messageKey !== note.messageKey)
      log(`voice notes: ${note.platform} ${note.fromOwner ? 'sent' : 'received'} note ${note.seq} now shows its words`)
      return
    }
    if (end === 'failed' || end === 'retryLater') log(`voice notes: ${note.platform} note ${note.seq}: ${end}: ${noteRecord(note.key)?.error ?? ''}`)
    const wait = Math.min(WAIT_CEILING_MS, Math.max(WAIT_FLOOR_MS, (now() - note.receivedAtMs) / 10))
    lookAgainAt.set(note.key, now() + (end === 'failed' ? WAIT_CEILING_MS : wait))
  }
  return {
    done: () => ends.done ?? 0,
    ends: () => ({ ...ends }),
    settled: async () => {
      while (running.size) await Promise.all(running.values())
    },
    pass() {
      startVoiceSettings(now())
      refresh()
      const records = noteRecords()
      const pause = voicePause()
      const lanes = pause && pause.until <= now() ? 1 : TRANSCRIBE_AT_ONCE
      const due = known.filter((note) => !running.has(note.key) && (lookAgainAt.get(note.key) ?? 0) <= now() && isDue(records.get(note.key) ?? null, now()))
      let started = 0
      for (const note of due) {
        if (running.size >= lanes) break
        if (running.has(note.key)) continue
        started++
        const work = runVoiceNote({ note, deps })
          .then((end) => settle(note, end))
          .catch((error) => log(`voice notes: ${note.platform} note ${note.seq}: ${messageOf(error)}`))
          .finally(() => void running.delete(note.key))
        running.set(note.key, work)
      }
      putState(VOICE_SCOPE, BEAT_KEY, { pid: process.pid, done: ends.done ?? 0 } satisfies VoiceBeat, now(), db())
      return { started, running: running.size, waiting: due.length - started }
    },
  }
}

export async function runVoiceQueue(options: VoiceQueueDeps & { stopped: () => boolean; sleep: (ms: number) => Promise<void> }): Promise<number> {
  const log = options.log ?? (() => undefined)
  const worker = voiceQueueWorker(options)
  let said = ''
  while (!options.stopped()) {
    let waiting = 0
    try {
      waiting = worker.pass().waiting
      said = ''
    } catch (error) {
      const problem = messageOf(error)
      if (problem !== said) log(`voice notes: this look failed and is tried again (${problem})`)
      said = problem
    }
    await options.sleep(waiting ? BUSY_LOOK_MS : LOOK_EVERY_MS)
  }
  await Promise.race([worker.settled(), new Promise<void>((done) => setTimeout(done, STOP_WAIT_MS).unref?.())])
  return worker.done()
}
