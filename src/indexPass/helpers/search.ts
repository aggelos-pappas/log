import { chunksOf, heldChunksOf, onePerPerson } from '../../search/conversations/helpers/index'
import type { Conversation, Embedder } from '../../search/conversations/types'
import { conversationsDbPath, indexedChunks, syncChunks } from '../../search/conversations/client'
import type { Database } from 'bun:sqlite'
import { useDatabase } from '../../storage/schema'

export interface SearchStageReport {
  chunks: number
  embedded: number
  removed: number
  created: boolean
  ms: number
}

export class SearchStage {
  private path: string
  private embedder: Embedder
  private batch: number
  private embedded = 0
  private removed = 0
  private created: boolean | null = null
  private started = performance.now()
  private told?: (done: number, total: number) => void

  constructor(embedder: Embedder, path = conversationsDbPath(), batch = 64, told?: (done: number, total: number) => void) {
    this.told = told
    this.embedder = embedder
    this.path = path
    this.batch = batch
  }

  async add(conversations: readonly Conversation[]): Promise<{ chunks: number; embedded: number }> {
    this.created ??= indexedChunks(this.path, this.embedder.model) === 0
    const merged = onePerPerson(conversations)
    const fresh = merged.flatMap((c) => chunksOf(c))
    const held = useDatabase(this.path, (handle) => heldChunksOf(handle, merged))
    const done = await syncChunks(this.path, fresh, held, this.embedder, this.batch, false, this.told)
    this.embedded += done.embedded
    this.removed += done.removed
    return { chunks: fresh.length, embedded: done.embedded }
  }

  pendingCount(): number {
    return 0
  }

  async flush(): Promise<SearchStageReport> {
    const report = { chunks: indexedChunks(this.path, this.embedder.model), embedded: this.embedded, removed: this.removed, created: this.created ?? false, ms: performance.now() - this.started }
    this.embedded = 0
    this.removed = 0
    this.created = false
    return report
  }

  async close(): Promise<void> {}
}

export async function embedConversations(conversations: readonly Conversation[], embedder: Embedder, path = conversationsDbPath(), told?: (done: number, total: number) => void): Promise<SearchStageReport> {
  const stage = new SearchStage(embedder, path, 64, told)
  await stage.add(conversations)
  return stage.flush()
}

export function searchPathOf(handle: Database): string {
  return handle.filename && handle.filename !== ':memory:' ? handle.filename : conversationsDbPath()
}

export function chunkCountOf(path = conversationsDbPath()): number {
  return indexedChunks(path)
}
