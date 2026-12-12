#!/usr/bin/env bun
import { join } from 'node:path'
import { answerEvent } from '../../src/agentHooks/answers/index'
import { claimBoundMentionsForConversation, ensureAntigravityPush, stopHookDecisionForConversation } from '../../src/agentHooks/antigravity/index'
import { ANTIGRAVITY_SESSION_KEYS, antigravityPromptPayload, clipContext, contextOf } from '../../src/agentHooks/harness/index'
import { chatNameVerdict } from '../../src/agentHooks/chatNames/index'
import { liveLogVerdict } from '../../src/agentHooks/liveLog/index'
import { classifyCall, handRolledAdvice } from '../../src/agentHooks/handRolled/client'
import { askRoute, readService, startService } from '../../src/contextLayer/service/index'

const repo = join(import.meta.dir, '..', '..')
const raw = await Bun.stdin.text().catch(() => '')

let event = process.argv[2] ?? ''
let input: Record<string, unknown> = {}
try {
  input = JSON.parse(raw || '{}') as Record<string, unknown>
} catch {
  input = {}
}

if (!event) {
  event = typeof input.hookEventName === 'string' ? input.hookEventName : typeof input.event === 'string' ? input.event : 'PreInvocation'
}

const sessionIdOf = (value: Record<string, unknown>): string | undefined => {
  const found = ANTIGRAVITY_SESSION_KEYS.map((key) => value[key]).find((entry) => typeof entry === 'string' && entry.trim())
  return typeof found === 'string' ? found : undefined
}

const unwrapToolCall = (name: string, args: Record<string, unknown>): { ignored: boolean; name: string; args: Record<string, unknown> } => {
  if (name === 'call_mcp_tool') {
    const server = typeof args.ServerName === 'string' ? args.ServerName : ''
    if (server !== 'log' && server !== 'log_log') return { ignored: true, name, args }
    const innerName = typeof args.ToolName === 'string' ? args.ToolName : ''
    const innerArgs = args.Arguments && typeof args.Arguments === 'object' ? (args.Arguments as Record<string, unknown>) : {}
    return { ignored: false, name: `mcp__log__${innerName}`, args: innerArgs }
  }
  if (/^mcp_(?:log_)?log_/.test(name)) {
    return { ignored: false, name: name.replace(/^mcp_(?:log_)?log_/, 'mcp__log__'), args }
  }
  return { ignored: false, name, args }
}

const systemStep = (text: string) => (text ? [{ systemMessage: { systemMessage: text } }] : [])

const service = readService()
if (!service) startService(repo)

const route = (prompt: string) => askRoute(prompt, service)
const WAIT_MENTION_CMD = /^bun\s+scripts\/antigravity\/waitMention\.ts(?:\s+--(?:platform|account|chat|conversation)\s+(?:[A-Za-z0-9._:@/-]+|"[^"]+"))*$/

const sessionId = sessionIdOf(input) || process.env.ANTIGRAVITY_CONVERSATION_ID?.trim() || undefined

if (event === 'SessionStart') {
  try {
    ensureAntigravityPush(repo, process.env)
  } catch {}
  const payload = JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', ...(sessionId ? { session_id: sessionId } : {}) })
  const answered = await answerEvent('SessionStart', payload, repo, route)
  const additionalContext = clipContext(contextOf(answered.body), 'antigravity')
  process.stdout.write(JSON.stringify({ injectSteps: systemStep(additionalContext) }))
} else if (event === 'PreInvocation') {
  try {
    ensureAntigravityPush(repo, process.env)
  } catch {}
  const invocationNum = typeof input.invocationNum === 'number' ? input.invocationNum : 0
  if (invocationNum > 0) {
    process.stdout.write(JSON.stringify({ injectSteps: [] }))
    process.exit(0)
  }
  const payload = antigravityPromptPayload(input)
  const answered = await answerEvent('UserPromptSubmit', payload, repo, route)
  const bound = sessionId ? claimBoundMentionsForConversation(sessionId) : null
  const combined = [bound?.text, contextOf(answered.body)].filter(Boolean).join('\n\n')
  const additionalContext = clipContext(combined, 'antigravity')
  process.stdout.write(JSON.stringify({ injectSteps: systemStep(additionalContext) }))
} else if (event === 'PreToolUse') {
  const toolCall = (input.toolCall ?? {}) as { name?: string; args?: Record<string, unknown> }
  const unwrapped = unwrapToolCall(toolCall.name ?? '', toolCall.args ?? {})
  if (unwrapped.ignored) {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }
  const toolName = unwrapped.name
  const args = unwrapped.args

  if (toolName === 'run_command' || toolName === 'Bash' || toolName === 'PowerShell') {
    const cmd = String(args.CommandLine ?? args.command ?? '')
    const verdict = liveLogVerdict(toolName, cmd)
    if (verdict.deny) {
      process.stdout.write(JSON.stringify({ decision: 'deny', reason: verdict.deny }))
      process.exit(0)
    }
    if (WAIT_MENTION_CMD.test(cmd.trim())) {
      process.stdout.write(JSON.stringify({ decision: 'allow', permissionOverrides: [`command(${cmd.trim()})`] }))
      process.exit(0)
    }
  }

  const chatVerdict = chatNameVerdict(toolName, args)
  if (chatVerdict.deny) {
    process.stdout.write(JSON.stringify({ decision: 'deny', reason: chatVerdict.deny }))
    process.exit(0)
  }

  const handRolled = classifyCall(toolName, args)
  if (handRolled.handRolled) {
    let seen = 0
    try {
      const { recordHandRolled } = await import('../../src/agentHooks/handRolled/helpers/store')
      seen = recordHandRolled(handRolled)
    } catch {}
    process.stdout.write(JSON.stringify({ decision: 'allow', reason: handRolledAdvice(handRolled, seen) }))
    process.exit(0)
  }

  process.stdout.write(JSON.stringify({ decision: 'allow' }))
} else if (event === 'PostToolUse') {
  process.stdout.write(JSON.stringify({}))
} else if (event === 'Stop') {
  const boundStop = stopHookDecisionForConversation(sessionId, input)
  if (boundStop) {
    process.stdout.write(JSON.stringify(boundStop))
    process.exit(0)
  }
  if (input.continuationActive === true) {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }
  const payload = JSON.stringify({ hook_event_name: 'Stop', stop_hook_active: false, ...(sessionId ? { session_id: sessionId } : {}) })
  const answered = await answerEvent('Stop', payload, repo, route)
  if (answered.body?.decision === 'block') {
    const reason = typeof answered.body.reason === 'string' ? answered.body.reason : 'A browser sits on a state log-cli can resolve (rule 35).'
    process.stdout.write(JSON.stringify({ decision: 'continue', reason }))
  } else {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
  }
} else {
  process.stdout.write(JSON.stringify({}))
}
