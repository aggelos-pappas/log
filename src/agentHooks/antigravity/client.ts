import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { Database } from 'bun:sqlite'
import { chatMessages } from '../../inbox/dbRead/index'
import { db } from '../../inbox/store/index'
import { processAlive } from '../../inbox/watch/index'
import { claimWaitingMentions, completeMentions, mentionLines, mentionWords, releaseMentions, scanMentions, waitingMentions } from '../../inbox/mention/index'
import type { MentionRow } from '../../inbox/mention/types'
import { MENTION_MAX_ROWS } from '../../inbox/mention/types'
import { routeDeps, routeOf, routeWaitingMentions } from '../../inbox/mentionRoute/index'
import { liveSessions } from '../../inbox/sessions/index'
import { deleteState, getState, putState } from '../../storage/state/index'
import {
  ANTIGRAVITY_BINDING_GRACE_MS,
  ANTIGRAVITY_PUSH_DEFAULT_MODEL,
  ANTIGRAVITY_PUSH_READER,
  ANTIGRAVITY_PUSH_SCOPE,
  ANTIGRAVITY_PUSH_SCRIPT,
  ANTIGRAVITY_WAIT_SCRIPT,
} from './types'
import type {
  AntigravityChatBinding,
  AntigravityConversationLink,
  AntigravityConversationState,
  AntigravityCreateResult,
  AntigravityDeliverResult,
  AntigravityPushDaemon,
  AntigravityPushEndpoint,
  AntigravityStopDecision,
} from './types'

const CODE_STAMP_FILES = [ANTIGRAVITY_PUSH_SCRIPT, 'src/agentHooks/antigravity/client.ts', 'src/agentHooks/antigravity/types.ts']

export function endpointFromEnv(env: NodeJS.ProcessEnv = process.env): AntigravityPushEndpoint | null {
  const address = env.ANTIGRAVITY_LS_ADDRESS?.trim()
  const csrfToken = env.ANTIGRAVITY_CSRF_TOKEN?.trim()
  if (!address || !csrfToken) return null
  const projectId = env.ANTIGRAVITY_PROJECT_ID?.trim() || undefined
  const model = env.LOG_ANTIGRAVITY_MODEL?.trim() || ANTIGRAVITY_PUSH_DEFAULT_MODEL
  return { address, csrfToken, ...(projectId ? { projectId } : {}), model, updatedAt: new Date().toISOString() }
}

export function antigravityPushCodeStamp(repo: string): number {
  let latest = 0
  for (const rel of CODE_STAMP_FILES) {
    try {
      const mtime = Math.floor(statSync(join(repo, rel)).mtimeMs)
      if (mtime > latest) latest = mtime
    } catch {}
  }
  return latest
}

export function saveAntigravityEndpoint(endpoint: AntigravityPushEndpoint, handle: Database = db()): void {
  putState(ANTIGRAVITY_PUSH_SCOPE, 'endpoint', endpoint, Date.now(), handle)
}

export function readAntigravityEndpoint(handle: Database = db()): AntigravityPushEndpoint | null {
  return getState<AntigravityPushEndpoint>(ANTIGRAVITY_PUSH_SCOPE, 'endpoint', {}, handle)?.body ?? null
}

export function readAntigravityDaemon(handle: Database = db()): AntigravityPushDaemon | null {
  return getState<AntigravityPushDaemon>(ANTIGRAVITY_PUSH_SCOPE, 'daemon', {}, handle)?.body ?? null
}

export function saveAntigravityDaemon(pid: number, codeStamp?: number, handle: Database = db()): void {
  putState(
    ANTIGRAVITY_PUSH_SCOPE,
    'daemon',
    { pid, startedAt: new Date().toISOString(), ...(codeStamp !== undefined ? { codeStamp } : {}) } satisfies AntigravityPushDaemon,
    Date.now(),
    handle,
  )
}

export function antigravityPushRunning(handle: Database = db()): boolean {
  const endpoint = readAntigravityEndpoint(handle)
  const daemon = readAntigravityDaemon(handle)
  return Boolean(endpoint && daemon && daemon.pid > 0 && processAlive(daemon.pid))
}

export function ensureAntigravityPush(repo: string, env: NodeJS.ProcessEnv = process.env, handle: Database = db()): number | null {
  if (env.LOG_INBOX_POLL === 'off' || env.LOG_ANTIGRAVITY_PUSH === 'off') return null
  const endpoint = endpointFromEnv(env)
  if (endpoint) saveAntigravityEndpoint(endpoint, handle)
  if (!endpoint && !readAntigravityEndpoint(handle)) return null
  const stamp = antigravityPushCodeStamp(repo)
  const held = readAntigravityDaemon(handle)
  if (held && held.pid > 0 && processAlive(held.pid) && (stamp === 0 || held.codeStamp === stamp)) return held.pid
  const child = spawn(process.execPath, [join(repo, ANTIGRAVITY_PUSH_SCRIPT)], {
    cwd: repo,
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    env: { ...env },
  })
  child.unref()
  if (!child.pid) return null
  saveAntigravityDaemon(child.pid, stamp || undefined, handle)
  return child.pid
}

export function chatKeyOf(platform: string, account: string, chatId: string): string {
  return `${platform}:${account}:${chatId}`
}

export function mentionChatKey(row: Pick<MentionRow, 'platform' | 'account' | 'conversationId'>): string {
  return chatKeyOf(row.platform, row.account, row.conversationId)
}

function chatBindingKey(chatKey: string): string {
  return `chat:${chatKey}`
}

function conversationLinkKey(conversationId: string): string {
  return `conv:${conversationId}`
}

export function readChatBinding(chatKey: string, handle: Database = db()): AntigravityChatBinding | null {
  return getState<AntigravityChatBinding>(ANTIGRAVITY_PUSH_SCOPE, chatBindingKey(chatKey), {}, handle)?.body ?? null
}

export function readChatBindingByConversation(conversationId: string, handle: Database = db()): AntigravityChatBinding | null {
  const link = getState<AntigravityConversationLink>(ANTIGRAVITY_PUSH_SCOPE, conversationLinkKey(conversationId), {}, handle)?.body
  if (!link?.chatKey) return null
  const binding = readChatBinding(link.chatKey, handle)
  if (!binding || binding.conversationId !== conversationId) return null
  return binding
}

export function saveChatBinding(binding: AntigravityChatBinding, handle: Database = db()): void {
  const now = Date.now()
  const existing = readChatBinding(binding.chatKey, handle)
  if (existing && existing.conversationId !== binding.conversationId) {
    deleteState(ANTIGRAVITY_PUSH_SCOPE, conversationLinkKey(existing.conversationId), handle)
  }
  putState(ANTIGRAVITY_PUSH_SCOPE, chatBindingKey(binding.chatKey), binding, now, handle)
  putState(ANTIGRAVITY_PUSH_SCOPE, conversationLinkKey(binding.conversationId), { chatKey: binding.chatKey } satisfies AntigravityConversationLink, now, handle)
}

export function clearChatBinding(chatKey: string, handle: Database = db()): void {
  const existing = readChatBinding(chatKey, handle)
  if (existing) deleteState(ANTIGRAVITY_PUSH_SCOPE, conversationLinkKey(existing.conversationId), handle)
  deleteState(ANTIGRAVITY_PUSH_SCOPE, chatBindingKey(chatKey), handle)
}

export function registerChatWaiter(
  input: { platform: string; account: string; chatId: string; who?: string; conversationId: string; pid: number },
  handle: Database = db(),
  now: number = Date.now(),
): AntigravityChatBinding {
  const chatKey = chatKeyOf(input.platform, input.account, input.chatId)
  const existing = readChatBinding(chatKey, handle)
  const iso = new Date(now).toISOString()
  const binding: AntigravityChatBinding = {
    chatKey,
    platform: input.platform,
    account: input.account,
    chatId: input.chatId,
    who: input.who || existing?.who || input.chatId,
    conversationId: input.conversationId,
    waiterPid: input.pid,
    waiterStartedAt: iso,
    createdAt: existing?.conversationId === input.conversationId ? existing.createdAt : iso,
    ...(existing?.conversationId === input.conversationId && existing.lastDeliveredAt ? { lastDeliveredAt: existing.lastDeliveredAt } : {}),
    updatedAt: iso,
  }
  saveChatBinding(binding, handle)
  return binding
}

export function markChatDelivered(chatKey: string, conversationId: string, clearWaiter: boolean, handle: Database = db(), now: number = Date.now()): AntigravityChatBinding | null {
  const existing = readChatBinding(chatKey, handle)
  if (!existing || existing.conversationId !== conversationId) return null
  const iso = new Date(now).toISOString()
  const updated: AntigravityChatBinding = {
    ...existing,
    lastDeliveredAt: iso,
    updatedAt: iso,
    ...(clearWaiter ? { waiterPid: undefined, waiterStartedAt: undefined } : {}),
  }
  saveChatBinding(updated, handle)
  return updated
}

export function mentionTitleOf(row: MentionRow): string {
  const label = (row.who && row.who !== row.conversationId ? row.who : row.conversationId).replace(/\s+/g, ' ').trim().slice(0, 48)
  return `@log · ${row.platform} · ${label}`
}

export function waitMentionCommand(target: { platform: string; account: string; chatId: string }): string {
  const quote = (value: string) => (/^[A-Za-z0-9._:@/-]+$/.test(value) ? value : `"${value.replace(/"/g, '\\"')}"`)
  return `bun ${ANTIGRAVITY_WAIT_SCRIPT} --platform ${quote(target.platform)} --account ${quote(target.account)} --chat ${quote(target.chatId)}`
}

export function mentionSessionPrompt(rows: readonly MentionRow[], chat: typeof chatMessages = chatMessages): string {
  const first = rows[0]
  const base = mentionLines(rows, chat)
  if (!first) return base
  const cmd = waitMentionCommand({ platform: first.platform, account: first.account, chatId: first.conversationId })
  const place = first.who !== first.conversationId ? `${first.platform} ${first.account} with ${first.who}` : `${first.platform} ${first.account} (chat ${first.conversationId})`
  return [
    base,
    '',
    `>>> SAME-CONTEXT SESSION: this Antigravity conversation owns @log mentions for ${place}.`,
    `Before ending your turn, launch the one-shot background listener with run_command (WaitMsBeforeAsync: 500, IsDaemon: false, omit NotificationTimeoutSeconds) so follow-up @log mentions in this chat wake THIS same conversation instead of creating a new one:`,
    `  ${cmd}`,
    `Do not wait for it to finish; end your turn once it is backgrounded.`,
  ].join('\n')
}

export function armWaiterPrompt(binding: AntigravityChatBinding): string {
  const cmd = waitMentionCommand(binding)
  const place = binding.who !== binding.chatId ? `${binding.platform} ${binding.account} with ${binding.who}` : `${binding.platform} ${binding.account} (chat ${binding.chatId})`
  return [
    `>>> KEEP THIS SAME SESSION ALIVE FOR ${place}:`,
    `Launch the background @log mention listener once with run_command (WaitMsBeforeAsync: 500, IsDaemon: false, omit NotificationTimeoutSeconds) so follow-up @log mentions in this chat resume this conversation instead of starting a new one:`,
    `  ${cmd}`,
    `Once it is running in the background, end your turn immediately without extra commentary.`,
  ].join('\n')
}

export async function getAntigravityConversation(
  endpoint: AntigravityPushEndpoint,
  conversationId: string,
  fetchFn: typeof fetch = fetch,
): Promise<AntigravityConversationState> {
  try {
    const response = await fetchFn(`http://${endpoint.address}/product.v1.ConversationService/GetConversation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'X-Antigravity-Csrf-Token': endpoint.csrfToken,
      },
      body: JSON.stringify({ conversationId }),
    })
    if (!response.ok) {
      return {
        ok: false,
        notFound: response.status === 404,
        error: `http ${response.status}: ${(await response.text().catch(() => '')).slice(0, 200)}`,
      }
    }
    const parsed = (await response.json()) as {
      id?: string
      annotations?: { archived?: boolean }
      state?: { runState?: string }
      conversation?: { id?: string; annotations?: { archived?: boolean }; state?: { runState?: string } }
    }
    const conv = parsed.conversation ?? parsed
    if (!conv?.id) return { ok: false, notFound: true, error: 'missing conversation' }
    return {
      ok: true,
      id: conv.id,
      archived: Boolean(conv.annotations?.archived),
      runState: conv.state?.runState,
    }
  } catch (error) {
    return { ok: false, error: String(error).slice(0, 200) }
  }
}

export async function createAntigravityConversation(
  endpoint: AntigravityPushEndpoint,
  title: string,
  promptText: string,
  options: { tags?: string[] } = {},
  fetchFn: typeof fetch = fetch,
): Promise<AntigravityCreateResult> {
  try {
    const body: Record<string, unknown> = {
      title,
      model: endpoint.model || ANTIGRAVITY_PUSH_DEFAULT_MODEL,
      tags: options.tags?.length ? options.tags : ['logMention'],
      prompt: [{ text: promptText }],
      ...(endpoint.projectId ? { projectId: endpoint.projectId } : {}),
    }
    const response = await fetchFn(`http://${endpoint.address}/product.v1.ConversationService/CreateConversation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'X-Antigravity-Csrf-Token': endpoint.csrfToken,
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) return { ok: false, error: `http ${response.status}: ${(await response.text().catch(() => '')).slice(0, 200)}` }
    const parsed = (await response.json()) as { conversation?: { id?: string } }
    return { ok: true, conversationId: parsed.conversation?.id }
  } catch (error) {
    return { ok: false, error: String(error).slice(0, 200) }
  }
}

export interface AntigravityDeliverDeps {
  create?: (endpoint: AntigravityPushEndpoint, title: string, promptText: string, options?: { tags?: string[] }) => Promise<AntigravityCreateResult>
  getConversation?: (endpoint: AntigravityPushEndpoint, conversationId: string) => Promise<AntigravityConversationState>
  alive?: (pid: number) => boolean
  now?: () => number
  graceMs?: number
  chat?: typeof chatMessages
  route?: boolean
}

export function routedToAntigravity(row: MentionRow, handle: Database = db()): boolean {
  const route = routeOf(row.messageKey, handle)
  return route?.state === 'routed' && route.target === ANTIGRAVITY_PUSH_READER
}

function bindingRecentMs(binding: AntigravityChatBinding): number {
  const timestamps = [binding.createdAt, binding.lastDeliveredAt, binding.waiterStartedAt]
    .map((v) => (v ? Date.parse(v) : Number.NaN))
    .filter((n) => Number.isFinite(n))
  return timestamps.length ? Math.max(...timestamps) : 0
}

export async function deliverPendingMentionsToAntigravity(
  handle: Database = db(),
  deps: AntigravityDeliverDeps = {},
): Promise<AntigravityDeliverResult> {
  const endpoint = readAntigravityEndpoint(handle)
  if (!endpoint) return { delivered: 0, deferred: 0, failed: 0, conversationIds: [] }
  const nowFn = deps.now ?? Date.now
  const chatFn = deps.chat ?? chatMessages
  const aliveFn = deps.alive ?? processAlive
  const createFn = deps.create ?? createAntigravityConversation
  const getConvFn = deps.getConversation ?? getAntigravityConversation
  const graceMs = deps.graceMs ?? ANTIGRAVITY_BINDING_GRACE_MS

  scanMentions(ANTIGRAVITY_PUSH_READER, {
    handle: () => handle,
    now: nowFn,
    words: () => mentionWords(),
    chat: (p, a, c, l) => chatFn(p, a, c, l),
  })
  if (deps.route !== false) await routeWaitingMentions(ANTIGRAVITY_PUSH_READER, { ...routeDeps, handle: () => handle, now: nowFn, sessions: () => liveSessions(nowFn(), handle) }).catch(() => null)

  const pending = waitingMentions(handle, undefined, MENTION_MAX_ROWS).filter((row) => routedToAntigravity(row, handle))
  if (!pending.length) return { delivered: 0, deferred: 0, failed: 0, conversationIds: [] }

  const groups = new Map<string, MentionRow[]>()
  for (const row of pending) {
    const key = mentionChatKey(row)
    groups.set(key, [...(groups.get(key) ?? []), row])
  }

  let delivered = 0
  let deferred = 0
  let failed = 0
  const conversationIds: string[] = []

  for (const [chatKey, rows] of groups) {
    const binding = readChatBinding(chatKey, handle)
    if (binding) {
      const waiterAlive = Boolean(binding.waiterPid && binding.waiterPid > 0 && aliveFn(binding.waiterPid))
      if (waiterAlive) {
        const conv = await getConvFn(endpoint, binding.conversationId)
        if (!conv.ok && conv.notFound) {
          clearChatBinding(chatKey, handle)
        } else if (conv.ok && conv.archived) {
          clearChatBinding(chatKey, handle)
        } else {
          deferred += rows.length
          continue
        }
      } else {
        const recent = bindingRecentMs(binding)
        if (recent > 0 && nowFn() - recent < graceMs) {
          deferred += rows.length
          continue
        }
        const conv = await getConvFn(endpoint, binding.conversationId)
        if (conv.ok && !conv.archived && conv.runState === 'RUN_STATE_RUNNING') {
          deferred += rows.length
          continue
        }
        if (!conv.ok && !conv.notFound) {
          deferred += rows.length
          continue
        }
        clearChatBinding(chatKey, handle)
      }
    }

    const turnId = `${ANTIGRAVITY_PUSH_READER}:${new Date(nowFn()).toISOString()}`
    const claimed = claimWaitingMentions(handle, rows, turnId, 'taken', undefined, nowFn())
    if (!claimed.length) continue
    const keys = claimed.map((r) => r.messageKey)
    const first = claimed[0]
    const prompt = mentionSessionPrompt(claimed, chatFn)
    const created = await createFn(endpoint, mentionTitleOf(first), prompt, { tags: ['logMention', `logChat:${chatKey}`] })
    if (created.ok) {
      const convId = created.conversationId ?? 'created'
      completeMentions(handle, keys, convId)
      if (created.conversationId) {
        const iso = new Date(nowFn()).toISOString()
        saveChatBinding(
          {
            chatKey,
            platform: first.platform,
            account: first.account,
            chatId: first.conversationId,
            who: first.who,
            conversationId: created.conversationId,
            createdAt: iso,
            lastDeliveredAt: iso,
            updatedAt: iso,
          },
          handle,
        )
        conversationIds.push(created.conversationId)
      }
      delivered += claimed.length
    } else {
      releaseMentions(handle, keys)
      failed += claimed.length
    }
  }

  return { delivered, deferred, failed, conversationIds }
}

export function claimBoundMentionsForConversation(
  conversationId: string,
  handle: Database = db(),
  now: number = Date.now(),
  chatFn: typeof chatMessages = chatMessages,
): { binding: AntigravityChatBinding; rows: MentionRow[]; text: string } | null {
  const binding = readChatBindingByConversation(conversationId, handle)
  if (!binding) return null
  scanMentions(ANTIGRAVITY_PUSH_READER, {
    handle: () => handle,
    now: () => now,
    words: () => mentionWords(),
    chat: (p, a, c, l) => chatFn(p, a, c, l),
  })
  const waiting = waitingMentions(handle, { platform: binding.platform, account: binding.account, conversationId: binding.chatId }, MENTION_MAX_ROWS).filter((row) => routedToAntigravity(row, handle))
  if (!waiting.length) return null
  const turnId = `antigravityHook:${conversationId}:${new Date(now).toISOString()}`
  const claimed = claimWaitingMentions(handle, waiting, turnId, 'done', conversationId, now)
  if (!claimed.length) return null
  markChatDelivered(binding.chatKey, conversationId, false, handle, now)
  return { binding, rows: claimed, text: mentionSessionPrompt(claimed, chatFn) }
}

export function stopHookDecisionForConversation(
  conversationId: string | undefined,
  input: Record<string, unknown>,
  handle: Database = db(),
  aliveFn: (pid: number) => boolean = processAlive,
  now: number = Date.now(),
): AntigravityStopDecision | null {
  if (!conversationId) return null
  if (input.continuationActive === true) return null
  const reason = typeof input.terminationReason === 'string' ? input.terminationReason : ''
  if (reason && reason !== 'NO_TOOL_CALL') return null
  const binding = readChatBindingByConversation(conversationId, handle)
  if (!binding) return null
  const pending = claimBoundMentionsForConversation(conversationId, handle, now)
  if (pending) return { decision: 'continue', reason: pending.text }
  const waiterAlive = Boolean(binding.waiterPid && binding.waiterPid > 0 && aliveFn(binding.waiterPid))
  if (waiterAlive) return null
  return { decision: 'continue', reason: armWaiterPrompt(binding) }
}
