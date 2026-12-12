import type { IdentityInfo } from '../types'

export const HATED_REASON_CHARS = 280

export const HATED_BLOCKS: readonly string[] = ['reachOut']

export interface HatedRow {
  platform: string
  userId: string
  personId: string | null
  reason: string | null
  addedBy: string
  addedAt: string
}

export interface HatedPerson {
  personId: string | null
  name: string | null
  reason: string | null
  addedBy: string
  addedAt: string
  identities: IdentityInfo[]
}

export interface HatedMark {
  reason: string | null
  addedAt: string
}

export interface HateTarget {
  personId: string | null
  identities: readonly IdentityInfo[]
}

export interface HateResult {
  personId: string | null
  changed: IdentityInfo[]
  already: IdentityInfo[]
}

export interface HatedCardsResult {
  blocks: unknown[]
  dropped: { path: string; why: string }[]
}
