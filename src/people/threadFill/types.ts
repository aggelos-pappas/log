import type { DbMessage } from '../../inbox/dbRead/types.ts'

export const DB_PLATFORM: Record<string, string> = { x: 'twitter' }

export interface ThreadFillDeps {
  chatsWith: (platform: string, account: string, who: string) => string[]
  read: (platform: string, account: string, conversationId: string, limit: number) => DbMessage[]
  timeZone?: string
  now?: Date
}

export interface ThreadFillResult {
  blocks: unknown[]
  dropped: { path: string; why: string }[]
}
