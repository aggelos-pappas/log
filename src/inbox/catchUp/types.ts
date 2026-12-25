import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec } from '../../platformKit/session/index'

export type PlatformRead = (account: PlatformAccount, spec: PlatformEngineSpec) => PlatformEngineRun

export interface ReadMessage {
  id?: string
  ts?: string
  at?: string
  from?: string | null
  fromId?: string | null
  fromPicture?: string | null
  userId?: string | null
  senderId?: string | null
  fromMe?: boolean
  bot?: boolean
  text?: string | null
  attachments?: MessageAttachment[]
  content?: unknown
  chatName?: string | null
}

export interface MessageAttachment {
  name: string
  type?: string
  path?: string
  error?: string
}

export interface CatchUpResult {
  appended: number
  refused?: string
  detail?: string
  skipped?: string[]
}

export const READ_GAP_MS: readonly [number, number] = [800, 2500]

export const BEHIND_WAIT_MS = 90_000
