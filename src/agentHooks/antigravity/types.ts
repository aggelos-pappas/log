export const ANTIGRAVITY_PUSH_SCOPE = 'antigravityPush' as const

export const ANTIGRAVITY_PUSH_READER = 'antigravityPush'

export const ANTIGRAVITY_PUSH_SCRIPT = 'scripts/antigravity/push.ts'

export const ANTIGRAVITY_WAIT_SCRIPT = 'scripts/antigravity/waitMention.ts'

export const ANTIGRAVITY_PUSH_FALLBACK_MS = 2_000

export const ANTIGRAVITY_BINDING_GRACE_MS = 20_000

export const ANTIGRAVITY_PUSH_DEFAULT_MODEL = 'flash'

export interface AntigravityPushEndpoint {
  address: string
  csrfToken: string
  projectId?: string
  model?: string
  updatedAt: string
}

export interface AntigravityPushDaemon {
  pid: number
  startedAt: string
  codeStamp?: number
}

export interface AntigravityChatBinding {
  chatKey: string
  platform: string
  account: string
  chatId: string
  who: string
  conversationId: string
  waiterPid?: number
  waiterStartedAt?: string
  createdAt: string
  lastDeliveredAt?: string
  updatedAt: string
}

export interface AntigravityConversationLink {
  chatKey: string
}

export interface AntigravityCreateResult {
  ok: boolean
  conversationId?: string
  error?: string
}

export interface AntigravityConversationState {
  ok: boolean
  id?: string
  runState?: string
  archived?: boolean
  notFound?: boolean
  error?: string
}

export interface AntigravityDeliverResult {
  delivered: number
  deferred: number
  failed: number
  conversationIds: string[]
}

export interface AntigravityStopDecision {
  decision: 'continue'
  reason: string
}
