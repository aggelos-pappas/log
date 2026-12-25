import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { db, immediate } from '../../../inbox/store/index'
import { deleteState, getState, putState } from '../../../storage/state/index'
import { hashOf } from '../client'
import { AUDIO_LEFTOVER, AUDIO_MARKER, CLAIM_BEAT_MS, CLAIM_SCOPE, CLAIM_STALE_MS, CLAIM_WAIT_MS, POLL_FOR_MS } from '../types'
import type { AssemblyAiClient, AudioClaim, MessageLink, Transcript, TranscribeAnswer } from '../types'
import type { Conversation } from '../../../search/conversations/types'
import { logHome } from '../../../config/logHome/index'

export function transcriptsRoot(): string {
  return process.env.LOG_TRANSCRIPTS_DIR || join(logHome(), 'transcripts')
}

const importedRoots = new Set<string>()

function putTranscript(transcript: Transcript, source: string): void {
  db().prepare('INSERT INTO transcripts (audioHash, provider, text, durationMs, createdAt, body) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(audioHash) DO UPDATE SET text = excluded.text, durationMs = excluded.durationMs, body = excluded.body').run(transcript.hash, source, transcript.text ?? '', typeof transcript.seconds === 'number' ? Math.round(transcript.seconds * 1000) : null, new Date().toISOString(), JSON.stringify(transcript))
}

export function importTranscriptFiles(root = transcriptsRoot()): number {
  if (importedRoots.has(root)) return 0
  importedRoots.add(root)
  const handle = db()
  const store = `transcriptFiles:${root}`
  if (handle.prepare("SELECT 1 FROM imports WHERE store = ? AND state = 'done'").get(store) || !existsSync(root)) return 0
  let count = 0
  handle.transaction(() => {
    for (const file of readdirSync(root).filter((f) => f.endsWith('.json'))) {
      try {
        const value = JSON.parse(readFileSync(join(root, file), 'utf8')) as unknown
        if (file === 'messages.json') {
          for (const [key, hash] of Object.entries(value as Record<string, string>)) handle.prepare('INSERT INTO transcriptLinks (linkKey, audioHash) VALUES (?, ?) ON CONFLICT(linkKey) DO NOTHING').run(key, hash)
          continue
        }
        const transcript = value as Transcript
        if (!transcript?.hash) continue
        if (!handle.prepare('SELECT 1 FROM transcripts WHERE audioHash = ?').get(transcript.hash)) {
          putTranscript(transcript, 'assemblyai')
          count++
        }
      } catch {}
    }
    handle.prepare("INSERT INTO imports (store, state, rows, detail, startedAt, endedAt) VALUES (?, 'done', ?, ?, ?, ?) ON CONFLICT(store) DO UPDATE SET state = 'done', rows = excluded.rows, endedAt = excluded.endedAt").run(store, count, root, new Date().toISOString(), new Date().toISOString())
  }).immediate()
  return count
}

export function readTranscript(hash: string, root = transcriptsRoot()): Transcript | null {
  importTranscriptFiles(root)
  const row = db().prepare('SELECT body, text, durationMs FROM transcripts WHERE audioHash = ?').get(hash) as { body: string | null; text: string; durationMs: number | null } | null
  if (!row) return null
  if (row.body) return JSON.parse(row.body) as Transcript
  return { hash, text: row.text, ...(row.durationMs !== null ? { seconds: row.durationMs / 1000 } : {}) } as Transcript
}

export function writeTranscript(transcript: Transcript, root = transcriptsRoot()): void {
  importTranscriptFiles(root)
  putTranscript(transcript, 'assemblyai')
}

export function linkKey(link: MessageLink): string {
  return `${link.platform}:${link.account}:${link.messageId}:${link.name}`
}

export function readLinks(root = transcriptsRoot()): Record<string, string> {
  importTranscriptFiles(root)
  const rows = db().prepare('SELECT linkKey, audioHash FROM transcriptLinks').all() as { linkKey: string; audioHash: string }[]
  return Object.fromEntries(rows.map((r) => [r.linkKey, r.audioHash]))
}

export function linkMessages(pairs: readonly { link: MessageLink; hash: string }[], root = transcriptsRoot()): void {
  if (!pairs.length) return
  importTranscriptFiles(root)
  const handle = db()
  handle.transaction(() => {
    for (const { link, hash } of pairs) handle.prepare('INSERT INTO transcriptLinks (linkKey, audioHash) VALUES (?, ?) ON CONFLICT(linkKey) DO UPDATE SET audioHash = excluded.audioHash').run(linkKey(link), hash)
  }).immediate()
}

export function transcriptOf(link: MessageLink, root = transcriptsRoot(), links: Record<string, string> = readLinks(root)): Transcript | null {
  const hash = links[linkKey(link)]
  return hash ? readTranscript(hash, root) : null
}

export function voiceNoteText(transcript: Transcript): string {
  const said = transcript.text.replace(/\s+/g, ' ').replace(/"/g, "'").trim()
  return said ? `(voice note: "${said}")` : '(voice note: no words in it)'
}

export function withTranscripts(text: string, find: (name: string) => Transcript | null): string {
  let replaced = false
  const out = text.replace(AUDIO_MARKER, (marker, name: string) => {
    const found = find(name.trim())
    if (!found) return marker
    replaced = true
    return voiceNoteText(found)
  })
  return replaced ? out.replace(AUDIO_LEFTOVER, '').trim() : out
}

export function applyTranscripts(conversations: readonly Conversation[], root = transcriptsRoot()): { conversations: Conversation[]; changed: Conversation[] } {
  const links = readLinks(root)
  if (!Object.keys(links).length) return { conversations: [...conversations], changed: [] }
  const changed: Conversation[] = []
  const out = conversations.map((c) => {
    let touched = false
    const messages = c.messages.map((m) => {
      if (!m.text.includes('(audio: ')) return m
      const text = withTranscripts(m.text, (name) => transcriptOf({ platform: c.platform, account: c.account, messageId: m.id, name }, root, links))
      if (text === m.text) return m
      touched = true
      return { ...m, text }
    })
    if (!touched) return c
    const next = { ...c, messages }
    changed.push(next)
    return next
  })
  return { conversations: out, changed }
}

export async function transcribeFile(path: string, file: string, client: AssemblyAiClient, root = transcriptsRoot()): Promise<TranscribeAnswer> {
  return transcribeBytes(new Uint8Array(readFileSync(path)), file, client, root)
}

export async function transcribeBytes(bytes: Uint8Array, file: string, client: AssemblyAiClient, root = transcriptsRoot(), waitForMs = POLL_FOR_MS): Promise<TranscribeAnswer> {
  const hash = hashOf(bytes)
  const token = randomUUID()
  const started = Date.now()
  for (;;) {
    const cached = readTranscript(hash, root)
    if (cached) return { ok: true, transcript: cached, cached: true }
    if (!client.hasKey) return client.transcribe(bytes, file, hash)
    const claimed = claimAudio(hash, token)
    if (claimed) return transcribeClaimed(bytes, file, hash, claimed, client, root)
    if (Date.now() - started > waitForMs) return { ok: false, code: 'transcriptionFailed', status: 0, error: 'another process still holds this audio file' }
    await new Promise<void>((done) => setTimeout(done, CLAIM_WAIT_MS))
  }
}

async function transcribeClaimed(bytes: Uint8Array, file: string, hash: string, claim: AudioClaim, client: AssemblyAiClient, root: string): Promise<TranscribeAnswer> {
  let jobId = claim.jobId
  const beat = setInterval(() => {
    try {
      updateClaim(hash, { ...claim, jobId })
    } catch {}
  }, CLAIM_BEAT_MS)
  beat.unref?.()
  try {
    const kept = readTranscript(hash, root)
    if (kept) return { ok: true, transcript: kept, cached: true }
    const answer = await client.transcribe(bytes, file, hash, {
      id: jobId,
      keep: (id) => {
        jobId = id
        updateClaim(hash, { ...claim, jobId })
      },
    })
    if (answer.ok) {
      writeTranscript(answer.transcript, root)
      jobId = null
    }
    return answer
  } finally {
    clearInterval(beat)
    releaseAudio(hash, claim, jobId)
  }
}

export function claimAudio(hash: string, token: string, now: number = Date.now(), alive: (pid: number) => boolean = processRuns): AudioClaim | null {
  return immediate((handle) => {
    const row = getState<AudioClaim>(CLAIM_SCOPE, hash, {}, handle)
    if (row?.body.held && now - row.updatedAt < CLAIM_STALE_MS && alive(row.body.pid)) return null
    const claim: AudioClaim = { token, pid: process.pid, held: true, jobId: row?.body.jobId ?? null }
    putState(CLAIM_SCOPE, hash, claim, now, handle)
    return claim
  })
}

function updateClaim(hash: string, claim: AudioClaim): void {
  immediate((handle) => {
    if (getState<AudioClaim>(CLAIM_SCOPE, hash, {}, handle)?.body.token === claim.token) putState(CLAIM_SCOPE, hash, claim, Date.now(), handle)
  })
}

function releaseAudio(hash: string, claim: AudioClaim, jobId: string | null): void {
  try {
    immediate((handle) => {
      if (getState<AudioClaim>(CLAIM_SCOPE, hash, {}, handle)?.body.token !== claim.token) return
      if (jobId) putState(CLAIM_SCOPE, hash, { ...claim, held: false, jobId }, Date.now(), handle)
      else deleteState(CLAIM_SCOPE, hash, handle)
    })
  } catch {}
}

function processRuns(pid: number): boolean {
  if (pid === process.pid) return true
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as { code?: string }).code === 'EPERM'
  }
}
