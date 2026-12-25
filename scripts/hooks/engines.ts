#!/usr/bin/env bun
import { join } from 'node:path'
import { enginesAnswer, mergeAnswers } from '../../src/agentHooks/answers/client'
import { hookHostOf, hostBody } from '../../src/agentHooks/harness/index'
import type { HookEvent } from '../../src/agentHooks/registry/types'

const raw = await Bun.stdin.text().catch(() => '')
let event = 'UserPromptSubmit'
try {
  event = (JSON.parse(raw || '{}') as { hook_event_name?: string }).hook_event_name ?? event
} catch {}

const answer = enginesAnswer(event as HookEvent, join(import.meta.dir, '..', '..'), raw)
const body = hostBody(hookHostOf(process.argv), event, mergeAnswers(event as HookEvent, [answer]))
if (body) process.stdout.write(JSON.stringify(body))
