import type { Database } from 'bun:sqlite'
import { getState, putState } from '../../storage/state/index'
import type { Conversation } from '../../search/conversations/types'
import { tornVectors } from '../../voice/pairs/helpers/health'
import { PASS_RETRY_MS, PASS_SCOPE, PASS_SLICE_CHATS, PASS_VOICE_MISSED } from '../types'

export interface VoiceWork {
  add: (conversations: readonly Conversation[]) => Promise<{ embedded: number }>
  flush: () => Promise<unknown>
  close: () => Promise<void>
}

export interface VoiceGuardOptions {
  make: () => VoiceWork
  read: (chatId: string) => Conversation[]
  log?: (line: string) => void
  clock?: () => number
  strict?: boolean
  repair?: (problem: string) => void
  waitMs?: number
}

export const VOICE_WAIT_MS = 10 * 60_000

const VOICE_CLOSE_MS = 10_000

export function voiceMissedOf(handle: Database): string[] {
  return getState<{ chatIds: string[] }>(PASS_SCOPE, PASS_VOICE_MISSED, {}, handle)?.body.chatIds ?? []
}

export class VoiceGuard {
  private handle: Database
  private options: VoiceGuardOptions
  private work: VoiceWork | null = null
  private touched = new Set<string>()
  private retryAt = 0
  private said = ''

  constructor(handle: Database, options: VoiceGuardOptions) {
    this.handle = handle
    this.options = options
  }

  problem(): string {
    return this.said
  }

  async add(chatId: string, conversations: readonly Conversation[]): Promise<number> {
    this.touched.add(chatId)
    if (this.now() < this.retryAt) {
      this.miss()
      return 0
    }
    try {
      this.work ??= this.options.make()
      return (await this.within(this.work.add(conversations))).embedded
    } catch (error) {
      await this.fail(error)
      return 0
    }
  }

  async flush(): Promise<void> {
    if (!this.work || !this.touched.size) return
    try {
      await this.within(this.work.flush())
      const done = this.touched
      this.touched = new Set()
      this.said = ''
      const missed = voiceMissedOf(this.handle)
      const left = missed.filter((id) => !done.has(id))
      if (left.length !== missed.length) this.save(left)
    } catch (error) {
      await this.fail(error)
    }
  }

  async retryMissed(limit: number = PASS_SLICE_CHATS): Promise<number> {
    if (this.now() < this.retryAt) return 0
    let embedded = 0
    for (const chatId of voiceMissedOf(this.handle).slice(0, limit)) {
      embedded += await this.add(chatId, this.options.read(chatId))
      if (this.now() >= this.retryAt) await this.flush()
      if (this.now() < this.retryAt) return embedded
    }
    return embedded
  }

  async close(): Promise<void> {
    const work = this.work
    this.work = null
    this.miss()
    if (work) await this.within(work.close(), VOICE_CLOSE_MS)
  }

  private async within<T>(work: Promise<T>, waitMs: number = this.options.waitMs ?? VOICE_WAIT_MS): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([work, new Promise<never>((_, refuse) => {
        timer = setTimeout(() => refuse(new Error(`the voice index didn't answer in ${Math.round(waitMs / 1000)} s`)), waitMs)
      })])
    } finally {
      clearTimeout(timer)
    }
  }

  private now(): number {
    return (this.options.clock ?? Date.now)()
  }

  private save(chatIds: readonly string[]): void {
    putState(PASS_SCOPE, PASS_VOICE_MISSED, { chatIds }, this.now(), this.handle)
  }

  private miss(): void {
    if (!this.touched.size) return
    const kept = voiceMissedOf(this.handle).filter((id) => !this.touched.has(id))
    const missed = [...kept, ...this.touched]
    this.touched.clear()
    this.save(missed)
  }

  private async fail(error: unknown): Promise<void> {
    this.miss()
    this.said = error instanceof Error ? error.message : String(error)
    this.retryAt = this.now() + PASS_RETRY_MS
    await this.close().catch(() => undefined)
    if (this.options.strict) throw error
    if (tornVectors(error)) this.options.repair?.(this.said)
    this.options.log?.(`indexpass: the voice index stopped (${this.said}); search and facts go on without it, trying voice again in ${Math.round(PASS_RETRY_MS / 60_000)} min`)
  }
}
