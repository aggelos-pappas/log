#!/usr/bin/env bun
import { hookHostOf, hostBody } from '../../src/agentHooks/harness/index'
import { pageStateTurn } from '../../src/agentHooks/pageState/client'
import type { HookEvent } from '../../src/agentHooks/registry/index'

const raw = await Bun.stdin.text().catch(() => '')
let input: { hook_event_name?: HookEvent } = {}
try {
  input = JSON.parse(raw || '{}') as { hook_event_name?: HookEvent }
} catch {
  input = {}
}
const event: HookEvent = input.hook_event_name ?? 'PostToolUse'
const body = hostBody(hookHostOf(process.argv), event, pageStateTurn(event, raw))
if (body) process.stdout.write(JSON.stringify(body))
