import { beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { tellDescriberCrash } from './helpers/health'
import { appendEvent, db, eventIdOf } from '../../inbox/store/index'
import { getState, listState, putState } from '../../storage/state/index'
import { runDescriber } from '../describer/index'
import { hashOf } from '../voiceNotes/client'
import { claimAudio, linkMessages, transcribeBytes, writeTranscript } from '../voiceNotes/helpers/store'
import { CLAIM_SCOPE, CLAIM_STALE_MS } from '../voiceNotes/types'
import type { AssemblyAiClient, TranscribeAnswer, TranscriptJob } from '../voiceNotes/types'
import { approveCatchUp, checkVoiceQueue, MAX_ATTEMPTS, noteRecords, PAUSE_MS, queuedNotes, retryFailed, startVoiceSettings, voicePause, voiceQueueStatus, voiceQueueWorker } from './index'
import type { VoiceQueueDeps } from './index'

const HOUR = 3_600_000
let dir = ''
let clock = 0
let n = 0
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'voiceQueue'))
  process.env.LOG_INBOX_STATE = dir
  delete process.env.LOG_INBOX_POLL
  clock = Date.now()
})

const iso = (ms: number) => new Date(ms).toISOString()

function arrive(platform: string, options: { at?: number; text?: string; box?: string; bytes?: string | null } = {}): string {
  const id = `m${++n}`
  const at = iso(options.at ?? clock)
  const name = `${id}.ogg`
  const message = { platform, account: 'a', conversationId: `c${platform}`, with: options.box === 'sent' ? 'me' : 'abby', text: options.text ?? `(audio: ${name})`, at, box: options.box ?? 'dm', seenAt: at, id }
  appendEvent({ platform, account: 'a', conversationId: message.conversationId, type: 'message', with: message.with, text: message.text, box: message.box, sourceAt: at, receivedAt: at, eventId: eventIdOf(message), payload: { id, fromMe: options.box === 'sent' } } as Parameters<typeof appendEvent>[0])
  if (options.bytes !== null) writeFileSync(join(dir, name), options.bytes ?? `sound of ${id}`)
  return id
}

const textOf = (id: string) => (db().prepare('SELECT text FROM messages WHERE platformMessageId = ?').get(id) as { text: string }).text
const alerts = (kind: string) => db().prepare('SELECT detail FROM alerts WHERE kind = ?').all(kind) as { detail: string }[]
const locate: VoiceQueueDeps['locate'] = (note) => {
  const path = join(dir, note.name)
  return existsSync(path) ? path : null
}

type Say = (calls: number, job?: TranscriptJob) => TranscribeAnswer | Promise<TranscribeAnswer>
const words = (hash: string, text: string): TranscribeAnswer => ({ ok: true, cached: false, transcript: { hash, text, languageCode: 'en', seconds: 3, transcriptId: 't', file: 'f', transcribedAt: iso(clock) } })
const refusal = (status: number, error = 'no'): TranscribeAnswer => ({ ok: false, code: 'transcriptionFailed', status, error })

function provider(say?: Say): AssemblyAiClient & { calls: string[] } {
  const calls: string[] = []
  return {
    hasKey: true,
    calls,
    async transcribe(_bytes, _file, hash, job) {
      calls.push(hash)
      return say ? say(calls.length, job) : words(hash, `words ${calls.length}`)
    },
  }
}

const worker = (client: AssemblyAiClient, more: Partial<VoiceQueueDeps> = {}) => voiceQueueWorker({ client: () => client, locate, now: () => clock, root: join(dir, 'transcripts'), ...more })
const run = async (w: ReturnType<typeof worker>, times = 1) => {
  for (let i = 0; i < times; i++) {
    w.pass()
    await w.settled()
  }
}

describe('new voice notes become words without anyone asking', () => {
  test('received and sent notes on every platform show their words, and search is told to read the chat again', async () => {
    startVoiceSettings(clock - 1)
    const ids = ['discord', 'twitter', 'instagram', 'slack', 'telegram'].flatMap((p) => [arrive(p), arrive(p, { box: 'sent' })])
    const client = provider()
    await run(worker(client), 4)
    expect(client.calls).toHaveLength(10)
    for (const id of ids) expect(textOf(id)).toMatch(/words \d+/)
    expect(queuedNotes()).toEqual([])
    expect(listState('indexStream', db()).filter((s) => s.key.startsWith('refresh:'))).toHaveLength(5)
  })

  test('a note with its file still missing waits without a try, and is taken once the file is there', async () => {
    startVoiceSettings(clock - 1)
    const id = arrive('slack', { bytes: null })
    const client = provider()
    const w = worker(client)
    await run(w)
    expect(client.calls).toEqual([])
    expect(noteRecords().size).toBe(0)
    expect(w.ends()).toEqual({ waitingForFile: 1 })
    writeFileSync(join(dir, `${id}.ogg`), 'late')
    clock += 6_000
    await run(w)
    expect(textOf(id)).toContain('words 1')
  })

  test('a marker that comes back after its words were saved gets them again, free', async () => {
    startVoiceSettings(clock - 1)
    const id = arrive('discord')
    const client = provider()
    const w = worker(client)
    await run(w)
    const said = textOf(id)
    db().prepare('UPDATE messages SET text = ? WHERE platformMessageId = ?').run(`(audio: ${id}.ogg)`, id)
    clock += 61_000
    await run(w)
    expect(textOf(id)).toBe(said)
    expect(client.calls).toHaveLength(1)
  })
})

describe('older notes never cost money without a yes', () => {
  test('old notes are held, free ones are applied, and approval lets the rest through', async () => {
    const old = arrive('discord', { at: clock - 30 * 24 * HOUR })
    const free = arrive('discord', { at: clock - 30 * 24 * HOUR })
    linkMessages([{ link: { platform: 'discord', account: 'a', messageId: free, name: `${free}.ogg` }, hash: 'known' }], join(dir, 'transcripts'))
    const known = words('known', 'already paid for')
    if (known.ok) writeTranscript(known.transcript, join(dir, 'transcripts'))
    const client = provider()
    const w = worker(client)
    await run(w)
    expect(client.calls).toEqual([])
    expect(textOf(free)).toContain('already paid for')
    expect(textOf(old)).toContain('(audio: ')
    expect(w.ends()).toEqual({ done: 1, heldForApproval: 1 })
    approveCatchUp(clock)
    clock += 11 * 60_000
    await run(w)
    expect(textOf(old)).toContain('words 1')
  })
})

describe('failures', () => {
  test('a note that keeps failing is tried 5 times with growing gaps, then says failed once, loudly', async () => {
    startVoiceSettings(clock - 1)
    arrive('twitter')
    const client = provider(() => refusal(500, 'server broke'))
    const w = worker(client)
    await run(w, 3)
    expect(client.calls).toHaveLength(1)
    for (let i = 0; i < 12; i++) {
      clock += 3 * HOUR
      await run(w)
    }
    expect(client.calls).toHaveLength(MAX_ATTEMPTS)
    expect([...noteRecords().values()]).toMatchObject([{ state: 'failed', attempts: MAX_ATTEMPTS, code: 'transcriptionFailed', error: 'server broke' }])
    expect(alerts('voiceNoteFailed')).toHaveLength(1)
    expect(retryFailed()).toBe(1)
    clock += 11 * 60_000
    await run(w)
    expect(client.calls).toHaveLength(MAX_ATTEMPTS + 1)
  })

  test('a provider refusal pauses all notes, uses up no try, alerts once, probes with one note, and goes on after', async () => {
    startVoiceSettings(clock - 1)
    for (let i = 0; i < 8; i++) arrive('discord')
    let broke = true
    const client = provider(() => (broke ? refusal(402, 'no credit') : words(hashOf(new Uint8Array([n])), 'ok')))
    const w = worker(client)
    await run(w, 5)
    expect(client.calls.length).toBeLessThanOrEqual(4)
    expect(noteRecords().size).toBe(0)
    const before = client.calls.length
    clock += PAUSE_MS + HOUR
    w.pass()
    await w.settled()
    expect(client.calls.length).toBe(before + 1)
    expect(alerts('transcriptionPaused')).toHaveLength(1)
    broke = false
    clock += PAUSE_MS + HOUR
    await run(w, 10)
    expect(voicePause()).toBeNull()
    expect(queuedNotes()).toEqual([])
  })
})

describe('crash, restart and duplicate claims', () => {
  test('a note whose process died in the middle is taken again, and never more than 5 times', async () => {
    startVoiceSettings(clock - 1)
    arrive('discord')
    const key = queuedNotes()[0].key
    putState('voiceNoteQueue', key, { state: 'transcribing', attempts: 2, nextAt: clock, code: null, error: null }, clock, db())
    const client = provider()
    await run(worker(client))
    expect(client.calls).toHaveLength(1)
    expect(queuedNotes()).toEqual([])
    arrive('discord')
    putState('voiceNoteQueue', queuedNotes()[0].key, { state: 'transcribing', attempts: MAX_ATTEMPTS, nextAt: clock, code: null, error: null }, clock, db())
    await run(worker(client))
    expect(client.calls).toHaveLength(1)
    expect([...noteRecords().values()][0].state).toBe('failed')
  })

  test('two workers on the same sound pay once', async () => {
    const bytes = new TextEncoder().encode('same sound')
    const client = provider(async () => {
      await Bun.sleep(300)
      return words(hashOf(bytes), 'once')
    })
    const root = join(dir, 'transcripts')
    const [a, b] = await Promise.all([transcribeBytes(bytes, 'a.ogg', client, root), transcribeBytes(bytes, 'b.ogg', client, root)])
    expect(client.calls).toHaveLength(1)
    expect([a, b].map((x) => x.ok && x.transcript.text)).toEqual(['once', 'once'])
    expect(listState(CLAIM_SCOPE, db())).toEqual([])
  })

  test('a claim is refused while its holder lives, and taken over with its paid job when the holder died or went quiet', () => {
    const now = Date.now()
    expect(claimAudio('h', 'one', now)).toMatchObject({ jobId: null })
    expect(claimAudio('h', 'two', now, () => true)).toBeNull()
    putState(CLAIM_SCOPE, 'h', { token: 'one', pid: 1, held: true, jobId: 'paid' }, now, db())
    expect(claimAudio('h', 'two', now, () => false)).toMatchObject({ token: 'two', jobId: 'paid' })
    expect(claimAudio('h', 'three', now + CLAIM_STALE_MS, () => true)).toMatchObject({ token: 'three', jobId: 'paid' })
  })

  test('a job that was already paid for is resumed, not bought again', async () => {
    const bytes = new TextEncoder().encode('half done')
    const hash = hashOf(bytes)
    putState(CLAIM_SCOPE, hash, { token: 'dead', pid: 999_999_999, held: true, jobId: 'job7' }, Date.now(), db())
    const seen: (string | null)[] = []
    const client = provider((_, job) => (seen.push(job?.id ?? null), words(hash, 'resumed')))
    expect(await transcribeBytes(bytes, 'x.ogg', client, join(dir, 'transcripts'))).toMatchObject({ ok: true })
    expect(seen).toEqual(['job7'])
    expect(getState(CLAIM_SCOPE, hash, {}, db())).toBeNull()
  })

  test('the one describer turns voice notes into words even when the vision model never loads', async () => {
    startVoiceSettings(clock - 1)
    const id = arrive('discord')
    const client = provider()
    const until = Date.now() + 3_000
    const done = await runDescriber({
      load: async () => {
        throw new Error('no sharp')
      },
      sleep: () => Bun.sleep(50),
      stopped: () => Date.now() > until || queuedNotes().length === 0,
      voiceNotes: { client: () => client, locate, root: join(dir, 'transcripts') },
    })
    expect(done).toEqual({ ok: true, described: 0 })
    expect(textOf(id)).toContain('words 1')
    expect(alerts('describerModel')).toHaveLength(1)
  })
})

describe('a stopped or stuck queue is said out loud', () => {
  const owner = (status: string) => db().prepare("INSERT OR REPLACE INTO owners (platform, account, pid, startedAt, heartbeat, status) VALUES ('model', 'describer', ?, ?, ?, ?)").run(process.pid, iso(clock - HOUR), iso(clock), status)

  test('a describer that is alive but never works on voice notes raises one alert an hour', () => {
    owner('streaming')
    expect(checkVoiceQueue(clock)).toContain('has not worked on voice notes')
    expect(checkVoiceQueue(clock + 6 * 60_000)).toBeNull()
    expect(alerts('voiceNotesStuck')).toHaveLength(1)
  })

  test('overdue notes raise an alert although the describer beats, and a healthy queue raises none', () => {
    owner('streaming')
    startVoiceSettings(clock - 2 * HOUR)
    putState('voiceNotes', 'beat', { pid: 1, done: 0 }, clock, db())
    expect(checkVoiceQueue(clock)).toBeNull()
    const id = arrive('discord', { at: clock - HOUR })
    clock += 6 * 60_000
    putState('voiceNotes', 'beat', { pid: 1, done: 0 }, clock, db())
    db().prepare(`INSERT INTO attachments (messageKey, kind, name, path, n) SELECT messageKey, 'audio', ?, ?, 0 FROM messages WHERE platformMessageId = ?`).run(`${id}.ogg`, join(dir, `${id}.ogg`), id)
    expect(checkVoiceQueue(clock)).toContain('1 voice note(s) wait')
    expect(voiceQueueStatus().rows).toEqual([{ platform: 'discord', counts: { queued: 1 }, oldestQueuedAt: expect.any(Number) }])
  })

  test('a crash alert names only what the last run logged, never an older error', () => {
    const start = '2026-01-01T00:00:00Z media describer: loading the vision model once\n'
    owner('streaming')
    writeFileSync(join(dir, 'watch.log'), `${start}SQLiteError: database or disk is full\n${start}ready\n`)
    expect(tellDescriberCrash(dir, clock)).toBe(true)
    expect(alerts('describerCrashed')[0]!.detail).toContain('ended without saying why')
    clock += 2 * HOUR
    db().prepare("UPDATE owners SET heartbeat = ? WHERE platform = 'model'").run(iso(clock))
    writeFileSync(join(dir, 'watch.log'), `${start}ready\nSQLiteError: database is locked\n`)
    expect(tellDescriberCrash(dir, clock)).toBe(true)
    expect(alerts('describerCrashed')[1]!.detail).toContain('database is locked')
  })
})
