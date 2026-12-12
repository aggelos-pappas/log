import type { MemoryHit } from '../types'
import type { RelateContext } from '../map/helpers/relationships'

export const GATHER_LIMITS = { people: 3, saidBy: 3, waiting: 5, memories: 5, lastLines: 2, text: 240 } as const

export interface GatherConversation {
  title: string
  text: string
  who: string | null
  where: string
  platform: string
  at: string | null
}

export interface GatherAsk {
  words?: string | null
  people?: readonly string[]
  conversations?: readonly GatherConversation[]
}

export interface GatherDeps {
  relate: (person: string) => Promise<RelateContext | null>
  memories: (words: string) => Promise<MemoryHit[]>
}
