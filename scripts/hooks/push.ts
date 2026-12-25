#!/usr/bin/env bun
import { READER_PATTERN } from '../../src/inbox/pending/index'
import { localEmotions, pipelineLabels, pushLabeller, startTeacher } from '../../src/inbox/pipeline/index'
import { createDecisionsClient } from '../../src/subq/decisions/index'
import { PUSH_ALERT_GAP_MS, pushAlerts, pushLoop, startPushLife, type PushBatch } from '../../src/inbox/push/index'
import { noteSession, notePushEnded, PUSH_LIFE_MS, rearmText } from '../../src/inbox/sessions/index'
import { join } from 'node:path'
import { routeWaitingMentions } from '../../src/inbox/mentionRoute/index'
import { localEmbedder } from '../../src/search/conversations/index'

const args = process.argv.slice(2)
const flag = (name: string) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? (args[at + 1] ?? '') : ''
}
const reader = flag('reader')
const host = flag('host') || 'claudeCode'
if (!READER_PATTERN.test(reader)) {
  process.stderr.write('log push: --reader <name> is required (letters, digits, _ and -), the same reader the session prompt hook uses, so a pushed message is never shown twice\n')
  process.exit(2)
}
const embedder = localEmbedder()
const emotions = localEmotions()
const label = process.env.LOG_PIPELINE === 'off' ? undefined : pushLabeller(() => ({ embedder, emotions, emotionsLater: true }))
if (label && process.env.LOG_PIPELINE_TEACHER !== 'off') startTeacher(() => ({ client: createDecisionsClient(), labels: pipelineLabels(), embedderModel: embedder.model }))
if (label) void Promise.all([embedder.embed(['warm']), emotions(['warm'])]).catch(() => null)
const beat = async () => {
  noteSession({ reader, harness: host, pid: process.pid, push: true })
  return routeWaitingMentions(reader)
}
const say = async (batch: PushBatch) => {
  for (const [index, alert] of pushAlerts(batch).entries()) {
    if (index) await Bun.sleep(PUSH_ALERT_GAP_MS)
    process.stdout.write(`${alert}\n`)
  }
}
const repo = join(import.meta.dir, '..', '..')
noteSession({ reader, harness: host, pid: process.pid, push: true })
const life = startPushLife(Number(process.env.LOG_PUSH_LIFE_MS) || PUSH_LIFE_MS[host] || null, (state) => {
  if (state === 'rearming') {
    notePushEnded(reader)
    void say({ reader, host, count: 0, context: rearmText('rearming', reader, host, repo) }).then(() => process.exit(0))
    return
  }
  process.exit(0)
})
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => life.send({ type: 'stop' }))
await pushLoop(reader, host, say, { label, beat })
