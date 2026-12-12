#!/usr/bin/env bun
import { join } from 'node:path'
import { answerEvent, hookStages } from '../../src/agentHooks/answers/index'
import { hookHostOf, hostBody, positionalOf } from '../../src/agentHooks/harness/index'
import type { HookEvent } from '../../src/agentHooks/registry/index'
import { askRoute, logTiming, readService, startService } from '../../src/contextLayer/service/index'
import { turnEvent } from '../../src/observability/turns/index'
import { noteHookSession } from '../../src/inbox/sessions/index'

const started = performance.now()
const bootedAt = Date.now()
const repo = join(import.meta.dir, '..', '..')
const host = hookHostOf(process.argv)
const raw = await Bun.stdin.text().catch(() => '')
let event = (positionalOf(process.argv.slice(2))[0] ?? '') as HookEvent
try {
  event = (event || (JSON.parse(raw || '{}') as { hook_event_name?: HookEvent }).hook_event_name || 'UserPromptSubmit') as HookEvent
} catch {
  event = event || 'UserPromptSubmit'
}
turnEvent(event, raw, host)
noteHookSession(raw, host, process.ppid)
const service = readService()
if (!service) startService(repo)
const answered = await answerEvent(event, raw, repo, (prompt) => askRoute(prompt, service), undefined, host)
const body = hostBody(host, event, answered.body)
const stages = hookStages(raw, answered.timings, { processAt: performance.timeOrigin, bootedAt })
const firstAt = Math.min(bootedAt, ...stages.map((s) => s.startedAt))
logTiming({ event, provider: host === 'claudeCode' ? 'hookEventProcess' : `hookEventProcess:${host}`, ms: Date.now() - firstAt, chars: JSON.stringify(body ?? '').length, outcome: answered.timings.map((t) => `${t.hook}${t.ok ? '' : '!'}:${Math.round(t.ms)}`).join(','), attrs: { workMs: Math.round(performance.now() - started) }, stages })
if (body) process.stdout.write(JSON.stringify(body))
