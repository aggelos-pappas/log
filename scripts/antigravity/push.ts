#!/usr/bin/env bun
import { join } from 'node:path'
import {
  ANTIGRAVITY_PUSH_FALLBACK_MS,
  antigravityPushCodeStamp,
  deliverPendingMentionsToAntigravity,
  readAntigravityDaemon,
  saveAntigravityDaemon,
} from '../../src/agentHooks/antigravity/index'
import { harnessOff } from '../../src/agentHooks/harness/off/client'
import { inboxMark, quietUntil, waitForInbox } from '../../src/inbox/push/index'
import { inboxRoot, processAlive } from '../../src/inbox/watch/index'
import { noteSession } from '../../src/inbox/sessions/index'
import { ANTIGRAVITY_PUSH_READER } from '../../src/agentHooks/antigravity/types'

const repo = join(import.meta.dir, '..', '..')
const stamp = antigravityPushCodeStamp(repo)
const held = readAntigravityDaemon()
if (held && held.pid !== process.pid && held.pid > 0 && processAlive(held.pid) && (stamp === 0 || held.codeStamp === stamp)) {
  process.exit(0)
}
saveAntigravityDaemon(process.pid, stamp || undefined)

const root = inboxRoot()
while (true) {
  const current = readAntigravityDaemon()
  if (current && current.pid !== process.pid && processAlive(current.pid)) process.exit(0)
  if (stamp > 0 && antigravityPushCodeStamp(repo) !== stamp) process.exit(0)
  if (harnessOff() || quietUntil(Date.now())) {
    await waitForInbox(root, 5_000)
    continue
  }
  noteSession({ reader: ANTIGRAVITY_PUSH_READER, harness: 'antigravity', pid: process.pid, push: true })
  const since = inboxMark()
  try {
    await deliverPendingMentionsToAntigravity()
  } catch {}
  await waitForInbox(root, ANTIGRAVITY_PUSH_FALLBACK_MS, since)
}
