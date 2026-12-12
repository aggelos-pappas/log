#!/usr/bin/env bun
import { join } from 'node:path'
import { readPending } from '../../src/inbox/pending/index'
import { superviseLocalWatchers } from '../../src/platformKit/watcher/index'
import { clearDeadQueueLocks, ensureLiveWatchers, hookReaderOf, inboxReaders, pollReaders, releasePoll, startDescriber } from '../../src/inbox/watch/index'
import { contextOutput, hookHostOf } from '../../src/agentHooks/harness/index'
import { noteHookSession, pushNoteOf } from '../../src/inbox/sessions/index'

const repo = join(import.meta.dir, '..', '..')

if (process.argv[2] === 'poll') {
  try {
    pollReaders(inboxReaders(repo))
  } finally {
    releasePoll()
  }
  process.exit(0)
}

const raw = await Bun.stdin.text().catch(() => '')
let event = 'UserPromptSubmit'
try {
  event = (JSON.parse(raw || '{}') as { hook_event_name?: string }).hook_event_name ?? event
} catch {}

noteHookSession(raw, hookHostOf(process.argv), process.ppid)
const host = hookHostOf(process.argv)
const reader = hookReaderOf(raw)
const pushNote = pushNoteOf(event, raw, host, repo)
if (event === 'Stop') {
  if (pushNote) process.stdout.write(JSON.stringify({ decision: 'block', reason: pushNote }))
  process.exit(0)
}
superviseLocalWatchers(repo)
clearDeadQueueLocks()
ensureLiveWatchers('model', ['describer'], () => startDescriber(repo))

const { text } = readPending(reader, { stored: event === 'SessionStart' })
const said = [pushNote, text].filter(Boolean).join('\n\n')
if (said) process.stdout.write(contextOutput(event, said, host))
