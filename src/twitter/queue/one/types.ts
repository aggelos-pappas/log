import type { BuildTarget, QueueAddition } from '../plan/index'

export interface QueueChange {
  change: { n: number; text?: string; drop?: true; followUp?: boolean }
  approvedBy: string
  window: string
  at: string
}

export type QueueHandoff = QueueAddition | QueueChange

export interface GivenTarget extends BuildTarget {
  action?: string
}

export const DEFAULT_MIN_GAP = 120

export const PICKED_UP_WITHIN_SECONDS = 20
