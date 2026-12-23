import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { SPAWNS_PROCESS_MS } from '../../../scripts/tests/timeouts'
import { appendEvent, db, eventIdOf } from '../../inbox/store/index'
import { queuedNotes, startVoiceSettings } from './index'

const CHILD = `
const { appendFileSync, existsSync } = await import('node:fs')
const { join } = await import('node:path')
const { voiceQueueWorker } = await import(process.env.QUEUE)
const dir = process.env.LOG_INBOX_STATE
const ledger = join(dir, 'ledger')
const client = { hasKey: true, async transcribe(bytes, file, hash, job) {
  if (!job.id) { appendFileSync(ledger, 'paid\\n'); job.keep('job1') } else appendFileSync(ledger, 'resumed ' + job.id + '\\n')
  if (process.env.HANG) { appendFileSync(ledger, 'hanging\\n'); await new Promise(() => setInterval(() => {}, 1000)) }
  return { ok: true, cached: false, transcript: { hash, text: 'after the crash', languageCode: 'en', seconds: 1, transcriptId: 'job1', file, transcribedAt: '2026-01-01T00:00:00Z' } }
} }
const worker = voiceQueueWorker({ client: () => client, root: join(dir, 't'), locate: (n) => join(dir, n.name) })
worker.pass()
await worker.settled()
process.exit(0)
`

test('a describer killed in the middle of a voice note: the next one finishes it and pays nothing more', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'voiceCrash'))
  process.env.LOG_INBOX_STATE = dir
  const at = new Date().toISOString()
  const message = { platform: 'discord', account: 'a', conversationId: 'c', with: 'abby', text: '(audio: n.ogg)', at, box: 'dm', seenAt: at, id: 'm1' }
  startVoiceSettings(Date.now() - 1000)
  appendEvent({ platform: 'discord', account: 'a', conversationId: 'c', type: 'message', with: 'abby', text: message.text, box: 'dm', sourceAt: at, receivedAt: at, eventId: eventIdOf(message), payload: { id: 'm1' } })
  writeFileSync(join(dir, 'n.ogg'), 'sound')
  writeFileSync(join(dir, 'child.ts'), CHILD)
  const ledger = join(dir, 'ledger')
  const child = (hang: boolean) => Bun.spawn([process.execPath, join(dir, 'child.ts')], { env: { ...process.env, LOG_INBOX_STATE: dir, QUEUE: join(import.meta.dir, 'index.ts'), ...(hang ? { HANG: '1' } : {}) }, stdout: 'ignore', stderr: 'inherit' })
  const first = child(true)
  for (let i = 0; i < 200 && !(existsSync(ledger) && readFileSync(ledger, 'utf8').includes('hanging')); i++) await Bun.sleep(50)
  first.kill(9)
  await first.exited
  expect(queuedNotes()).toHaveLength(1)
  await child(false).exited
  expect(readFileSync(ledger, 'utf8').trim().split('\n')).toEqual(['paid', 'hanging', 'resumed job1'])
  expect((db().prepare('SELECT text FROM messages').get() as { text: string }).text).toContain('after the crash')
}, SPAWNS_PROCESS_MS)
