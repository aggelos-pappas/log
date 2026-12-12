export const THREAD_TURNS = 4

export const THREAD_CHARS = 280

export interface ThreadTurn {
  id: string
  who: string
  fromOwner: boolean
  text: string
  at?: string | null
  url?: string | null
}

export interface ThreadRead {
  turns: ThreadTurn[]
  complete: boolean
  earlier: boolean
  note?: string | null
  answers?: string | null
}

export type ReplyChain = (replyToKey: string, depth: number, before?: { at: string; key?: string; chatId?: string }) => ThreadRead
