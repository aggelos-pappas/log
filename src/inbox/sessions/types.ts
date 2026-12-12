export const SESSION_SCOPE = 'liveSession' as const

export const SESSION_PROMPT_LIVE_MS = 6 * 60 * 60_000

export const SESSION_PUSH_LIVE_MS = 2 * 60_000

export const SESSION_SAID_CHARS = 60

export const SESSION_PIDS = 6

export interface LiveSession {
  reader: string
  harness: string
  pids: number[]
  pushPid?: number
  cwd?: string
  said?: string
  promptAt?: string
  pushAt?: string
  pushEndedAt?: string
  rearmAskedAt?: string
  seenAt: string
}

export interface SessionNote {
  reader: string
  harness?: string
  pid?: number
  push?: boolean
  cwd?: string
  said?: string
}

export type PidAlive = (pid: number) => boolean

export const PUSH_LIFE_MS: Readonly<Record<string, number>> = { claudeCode: 28 * 60_000 }

export const PUSH_REARM_ASK_MS = 5 * 60_000

export const PUSH_MONITOR_TIMEOUT_MS = 30 * 60_000

export const PUSH_STATES = ['pushing', 'rearming', 'down', 'never'] as const

export type PushState = (typeof PUSH_STATES)[number]
