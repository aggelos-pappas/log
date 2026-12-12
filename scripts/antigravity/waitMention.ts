#!/usr/bin/env bun
import {
  ANTIGRAVITY_PUSH_FALLBACK_MS,
  ANTIGRAVITY_PUSH_READER,
  chatKeyOf,
  clearChatBinding,
  getAntigravityConversation,
  markChatDelivered,
  mentionSessionPrompt,
  readAntigravityEndpoint,
  readChatBinding,
  readChatBindingByConversation,
  registerChatWaiter,
  saveChatBinding,
} from '../../src/agentHooks/antigravity/index'
import { harnessOff } from '../../src/agentHooks/harness/off/client'
import { chatMessages } from '../../src/inbox/dbRead/index'
import { claimWaitingMentions, mentionWords, scanMentions, waitingMentions } from '../../src/inbox/mention/index'
import { inboxMark, quietUntil, waitForInbox } from '../../src/inbox/push/index'
import { db } from '../../src/inbox/store/index'
import { inboxRoot, processAlive } from '../../src/inbox/watch/index'

const args = process.argv.slice(2)
const flag = (name: string): string => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? (args[at + 1] ?? '').trim() : ''
}

const conversationId = flag('conversation') || (process.env.ANTIGRAVITY_CONVERSATION_ID ?? '').trim()
if (!conversationId) {
  process.stderr.write('waitMention: missing --conversation and ANTIGRAVITY_CONVERSATION_ID\n')
  process.exit(2)
}

const handle = db()
const existingByConv = readChatBindingByConversation(conversationId, handle)
const platform = flag('platform') || existingByConv?.platform || ''
const account = flag('account') || existingByConv?.account || ''
const chatId = flag('chat') || existingByConv?.chatId || ''

if (!platform || !account || !chatId) {
  process.stderr.write('waitMention: missing --platform/--account/--chat and no existing binding for this conversation\n')
  process.exit(2)
}

const chatKey = chatKeyOf(platform, account, chatId)
const existing = readChatBinding(chatKey, handle)
if (
  existing &&
  existing.conversationId === conversationId &&
  existing.waiterPid &&
  existing.waiterPid !== process.pid &&
  processAlive(existing.waiterPid)
) {
  process.stdout.write(`Already listening for @log mentions in ${platform} ${account} (chat ${chatId}, pid ${existing.waiterPid}).\n`)
  process.exit(0)
}

registerChatWaiter({ platform, account, chatId, who: existing?.who, conversationId, pid: process.pid }, handle)

const clearOwnWaiter = () => {
  try {
    const current = readChatBinding(chatKey, handle)
    if (current && current.conversationId === conversationId && current.waiterPid === process.pid) {
      saveChatBinding({ ...current, waiterPid: undefined, waiterStartedAt: undefined, updatedAt: new Date().toISOString() }, handle)
    }
  } catch {}
}

process.on('SIGINT', () => {
  clearOwnWaiter()
  process.exit(0)
})
process.on('SIGTERM', () => {
  clearOwnWaiter()
  process.exit(0)
})

const root = inboxRoot()
while (true) {
  const current = readChatBinding(chatKey, handle)
  if (!current || current.conversationId !== conversationId || current.waiterPid !== process.pid) {
    process.exit(0)
  }
  if (harnessOff() || quietUntil(Date.now())) {
    await waitForInbox(root, 5_000)
    continue
  }
  const since = inboxMark()
  try {
    const now = Date.now()
    scanMentions(ANTIGRAVITY_PUSH_READER, {
      handle: () => handle,
      now: () => now,
      words: () => mentionWords(),
      chat: (p, a, c, l) => chatMessages(p, a, c, l),
    })
    const pending = waitingMentions(handle, { platform, account, conversationId: chatId })
    if (pending.length) {
      const endpoint = readAntigravityEndpoint(handle)
      if (endpoint) {
        const conv = await getAntigravityConversation(endpoint, conversationId)
        if ((!conv.ok && conv.notFound) || (conv.ok && conv.archived)) {
          clearChatBinding(chatKey, handle)
          process.exit(0)
        }
      }
      const turnId = `antigravityWait:${conversationId}:${new Date(now).toISOString()}`
      const claimed = claimWaitingMentions(handle, pending, turnId, 'done', conversationId, now)
      if (claimed.length) {
        markChatDelivered(chatKey, conversationId, true, handle, now)
        process.stdout.write(`${mentionSessionPrompt(claimed, chatMessages)}\n`)
        process.exit(0)
      }
    }
  } catch {}
  await waitForInbox(root, ANTIGRAVITY_PUSH_FALLBACK_MS, since)
}
