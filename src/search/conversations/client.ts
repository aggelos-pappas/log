import { timedSync } from '../../observability/timing/index'
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { BM25, tokenize } from 'bm25s'
import { VectorDB } from 'verso-db'
import type { Collection } from 'verso-db'
import { bayesFusion, chunkPlace, chunksOf, onePerPerson, percentiles, placeFromBox, placeMatches, reciprocalRankFusion } from './helpers/index'
import type { Scored } from './helpers/index'
import { IndexDamaged, indexReadable, readIndexJson, replaceDirAtomic, withIndexLock, writeFileAtomic } from './helpers/indexFiles'
import { RELATION_TRUST, SEARCH_DEPTH } from './types'
import type { Chunk, Conversation, Embedder, Latency, SearchHit, SearchOptions } from './types'
import type { TwitterDmConversation } from '../../twitter/account/session/index'
import { applyTranscripts } from '../../media/voiceNotes/helpers/store'
import { isXConversationId, personKeyOf } from '../../twitter/dm/person/client'
import type { Database } from 'bun:sqlite'
import { defaultDbPath, useDatabase } from '../../storage/schema'
import { loadConversationRows, saveConversationRows } from '../../storage/platform'
import { logHome } from '../../config/logHome/index'

type ChunkMeta = { platform: string; account: string; conversationId: string; at: string }

export interface ConversationIndex {
  dir: string
  chunks: Chunk[]
  byId: Map<string, Chunk>
  keyword: BM25
  embedder: Embedder
  vectors: Collection<ChunkMeta>
  close(): Promise<void>
}

export function searchRoot(): string {
  return process.env.LOG_SEARCH_DIR || join(logHome(), 'search')
}

export function conversationsRoot(): string {
  return process.env.LOG_CONVERSATIONS_DIR || join(logHome(), 'conversations')
}

export function conversationsDbPath(): string {
  return process.env.LOG_CONVERSATIONS_DIR ? join(process.env.LOG_CONVERSATIONS_DIR, 'log.db') : defaultDbPath()
}

const importedFrom = new Set<string>()

function withConversationsDb<T>(path: string, work: (handle: Database) => T): T {
  return useDatabase(path, (handle) => {
    if (!importedFrom.has(path)) {
      importedFrom.add(path)
      if (path === join(logHome(), 'log.db')) importOldConversations(handle)
    }
    return work(handle)
  })
}

export function readConversationFiles(root = conversationsRoot()): Conversation[] {
  const out: Conversation[] = []
  if (!existsSync(root)) return out
  for (const platform of readdirSync(root)) {
    for (const account of readdirSync(join(root, platform))) {
      for (const file of readdirSync(join(root, platform, account))) {
        if (!file.endsWith('.json')) continue
        try {
          out.push(JSON.parse(readFileSync(join(root, platform, account, file), 'utf8')) as Conversation)
        } catch {
          continue
        }
      }
    }
  }
  return out
}

export function importOldConversations(handle: Database, root = join(logHome(), 'conversations'), now: Date = new Date()): { files: number; messages: number } | null {
  const done = handle.prepare("SELECT state FROM imports WHERE store = 'conversations'").get() as { state: string } | null
  if (done?.state === 'done') return null
  const files = readConversationFiles(root)
  const messages = saveConversationRows(handle, files)
  handle.prepare("INSERT INTO imports (store, state, files, rows, detail, startedAt, endedAt) VALUES ('conversations', 'done', ?, ?, ?, ?, ?) ON CONFLICT(store) DO UPDATE SET state = 'done', files = excluded.files, rows = excluded.rows, detail = excluded.detail, endedAt = excluded.endedAt").run(files.length, messages, root, now.toISOString(), new Date().toISOString())
  return { files: files.length, messages }
}

export function saveConversations(conversations: Conversation[], path = conversationsDbPath()): number {
  withConversationsDb(path, (handle) => {
    const withText = timedSync('keep.transcripts', () => applyTranscripts(conversations).conversations)
    timedSync('keep.rows', () => saveConversationRows(handle, withText))
  })
  return conversations.length
}

const loaded = new Map<string, { stamp: string; conversations: Conversation[] }>()

export function loadConversations(path = conversationsDbPath(), filter: { platform?: string } = {}): Conversation[] {
  const all = withConversationsDb(path, (handle) => {
    const row = handle.prepare('SELECT COALESCE(MAX(seq), 0) AS last FROM events').get() as { last: number }
    const stamp = String(row.last)
    const held = loaded.get(path)
    if (held?.stamp === stamp) return held.conversations
    const conversations = loadConversationRows(handle)
    loaded.set(path, { stamp, conversations })
    return conversations
  })
  const named = withSiblingNames(all)
  return filter.platform ? named.filter((c) => c.platform === filter.platform) : named
}

const pairKeyOf = (conversationId: string): string | null => (isXConversationId(conversationId) ? personKeyOf(conversationId) : null)

export function withSiblingNames(conversations: readonly Conversation[]): Conversation[] {
  const names = new Map<string, string[]>()
  for (const c of conversations) {
    const key = c.platform === 'twitter' ? pairKeyOf(c.conversationId) : null
    if (key && c.with.some(Boolean)) names.set(`${c.account} ${key}`, c.with)
  }
  return conversations.map((c) => {
    if (c.platform !== 'twitter' || c.with.some(Boolean)) return c
    const key = pairKeyOf(c.conversationId)
    const sibling = key ? names.get(`${c.account} ${key}`) : undefined
    return sibling ? { ...c, with: sibling } : c
  })
}

function queryTerms(query: string): string[][] {
  const tokens = tokenize([query])
  const words = new Map([...tokens.vocab].map(([word, id]) => [id, word]))
  return [tokens.ids[0].map((id) => words.get(id) ?? '').filter(Boolean)]
}

export async function buildIndex(conversations: Conversation[], embedder: Embedder, dir = join(searchRoot(), 'conversations'), batch = 64): Promise<{ chunks: number; conversations: number; ms: number }> {
  return withIndexLock(dir, () => buildIndexUnlocked(conversations, embedder, dir, batch))
}

async function buildIndexUnlocked(conversations: Conversation[], embedder: Embedder, dir: string, batch: number): Promise<{ chunks: number; conversations: number; ms: number }> {
  const started = performance.now()
  const merged = onePerPerson(conversations)
  const chunks = merged.flatMap((c) => chunksOf(c))
  await replaceDirAtomic(dir, async (temp) => {
    mkdirSync(temp, { recursive: true })
    const keyword = new BM25()
    keyword.index(tokenize(chunks.map((c) => c.text)))
    await keyword.save(join(temp, 'bm25'))
    const db = await VectorDB.open({ path: join(temp, 'vectors') })
    try {
      const collection = await db.createCollection<ChunkMeta>('chunks', { vector: { dimensions: embedder.dimensions, metric: 'cosine' }, index: { type: 'hnsw', profile: 'balanced' } })
      for (let start = 0; start < chunks.length; start += batch) {
        const slice = chunks.slice(start, start + batch)
        const vectors = await embedder.embed(slice.map((c) => c.text))
        await collection.insert(slice.map((c, i) => ({ id: c.id, vector: vectors[i], metadata: { platform: c.platform, account: c.account, conversationId: c.conversationId, at: c.at ?? '' } })))
      }
    } finally {
      await db.close()
    }
    writeFileAtomic(join(temp, 'chunks.json'), JSON.stringify(chunks))
    writeFileAtomic(join(temp, 'model.json'), JSON.stringify({ model: embedder.model, dimensions: embedder.dimensions, builtAt: new Date().toISOString() }))
  })
  return { chunks: chunks.length, conversations: merged.length, ms: performance.now() - started }
}

export async function updateIndex(conversations: Conversation[], embedder: Embedder, dir = join(searchRoot(), 'conversations'), batch = 64): Promise<{ chunks: number; conversations: number; embedded: number; removed: number; ms: number; rebuilt: boolean }> {
  return withIndexLock(dir, async () => {
    const started = performance.now()
    const rebuild = async () => {
      const built = await buildIndexUnlocked(conversations, embedder, dir, batch)
      return { ...built, embedded: built.chunks, removed: 0, rebuilt: true }
    }
    if (!indexReadable(dir)) return rebuild()
    const model = readIndexJson<{ model: string; dimensions: number }>(join(dir, 'model.json'))
    if (model.model !== embedder.model || model.dimensions !== embedder.dimensions) return rebuild()
    const merged = onePerPerson(conversations)
    const chunks = merged.flatMap((c) => chunksOf(c))
    const held = new Map(readIndexJson<Chunk[]>(join(dir, 'chunks.json')).map((c) => [c.id, c]))
    const fresh = chunks.filter((c) => held.get(c.id)?.text !== c.text)
    const relabelled = chunks.some((c) => JSON.stringify(held.get(c.id)?.place ?? null) !== JSON.stringify(c.place ?? null))
    const ids = new Set(chunks.map((c) => c.id))
    const gone = [...held.keys()].filter((id) => !ids.has(id))
    if (!fresh.length && !gone.length && !relabelled) return { chunks: chunks.length, conversations: merged.length, embedded: 0, removed: 0, ms: performance.now() - started, rebuilt: false }
    const db = await VectorDB.open({ path: join(dir, 'vectors') })
    try {
      const collection = await db.collection<ChunkMeta>('chunks')
      if (gone.length) await collection.delete(gone)
      for (let start = 0; start < fresh.length; start += batch) {
        const slice = fresh.slice(start, start + batch)
        const vectors = await embedder.embed(slice.map((c) => c.text))
        await collection.upsert(slice.map((c, i) => ({ id: c.id, vector: vectors[i], metadata: { platform: c.platform, account: c.account, conversationId: c.conversationId, at: c.at ?? '' } })))
      }
    } finally {
      await db.close()
    }
    await writeKeywordAndChunks(dir, chunks, embedder)
    return { chunks: chunks.length, conversations: merged.length, embedded: fresh.length, removed: gone.length, ms: performance.now() - started, rebuilt: false }
  })
}

export async function writeKeywordAndChunks(dir: string, chunks: Chunk[], embedder: Embedder): Promise<void> {
  mkdirSync(dir, { recursive: true })
  const keyword = new BM25()
  keyword.index(tokenize(chunks.map((c) => c.text)))
  await replaceDirAtomic(join(dir, 'bm25'), (temp) => keyword.save(temp))
  writeFileAtomic(join(dir, 'chunks.json'), JSON.stringify(chunks))
  writeFileAtomic(join(dir, 'model.json'), JSON.stringify({ model: embedder.model, dimensions: embedder.dimensions, builtAt: new Date().toISOString() }))
}

export function twitterConversationOf(account: string, c: TwitterDmConversation): Conversation {
  return {
    platform: 'twitter',
    account,
    conversationId: c.conversationId,
    box: c.box ?? 'inbox',
    with: c.with.map((p) => p.handle ?? p.userId),
    place: placeFromBox('twitter', c.box ?? 'inbox', c.conversationId),
    messages: c.messages.map((m) => ({ id: m.id, at: m.time ?? null, from: m.from ?? null, fromMe: m.fromMe === true, text: m.text ?? '' })),
  }
}

export async function openIndex(embedder: Embedder, dir = join(searchRoot(), 'conversations')): Promise<ConversationIndex> {
  if (!existsSync(join(dir, 'chunks.json'))) throw new Error(`no conversation index at ${dir}: build it with \`log search index\``)
  const chunks = readIndexJson<Chunk[]>(join(dir, 'chunks.json'))
  const keyword = await BM25.load(join(dir, 'bm25')).catch((error: unknown) => {
    throw new IndexDamaged(join(dir, 'bm25'), error)
  })
  const db = await VectorDB.open({ path: join(dir, 'vectors') })
  const vectors = await db.collection<ChunkMeta>('chunks')
  return { dir, chunks, byId: new Map(chunks.map((c) => [c.id, c])), keyword, embedder, vectors, close: () => db.close() }
}

function passes(chunk: Chunk, options: SearchOptions): boolean {
  if (options.platform && chunk.platform !== options.platform) return false
  if (options.account && chunk.account !== options.account) return false
  if (options.with && !chunk.with.some((w) => w.toLowerCase() === options.with!.toLowerCase().replace(/^@/, ''))) return false
  if (options.after && (chunk.at ?? '') < options.after) return false
  return placeMatches(chunkPlace(chunk), options)
}

export function relationList(index: ConversationIndex, relation: (chunk: Chunk) => number, options: SearchOptions = {}): Scored[] {
  const found: (Scored & { at: string })[] = []
  for (const chunk of index.chunks) {
    if (!passes(chunk, options)) continue
    const score = relation(chunk)
    if (score > 0) found.push({ id: chunk.id, score, at: chunk.at ?? '' })
  }
  return found.sort((a, b) => b.score - a.score || b.at.localeCompare(a.at)).map(({ id, score }) => ({ id, score }))
}

export async function search(index: ConversationIndex, query: string, options: SearchOptions = {}): Promise<SearchHit[]> {
  const limit = options.limit ?? 10
  const filtered = Boolean(options.platform || options.account || options.with || options.after || options.kind || options.server || options.channel)
  const depth = Math.min(index.chunks.length, (options.depth ?? SEARCH_DEPTH) * (filtered ? 4 : 1))
  if (!depth) return []
  const keywordList = (async () => {
    const terms = queryTerms(query)
    if (!terms[0].length) return []
    const found = index.keyword.retrieve(terms, { k: depth })
    return Array.from(found.documents[0]).map((n, i) => ({ id: index.chunks[n as number].id, score: Number(found.scores[0][i]) })).filter((s) => s.score > 0)
  })()
  const meaningList = (async () => {
    const [vector] = await index.embedder.embed([query])
    const found = await index.vectors.search({ vector, limit: depth })
    return found.matches.map((m: { id: string | number; score: number }) => ({ id: String(m.id), score: m.score }))
  })()
  const [byKeyword, byMeaning] = await Promise.all([keywordList, meaningList])
  const keep = (list: Scored[]) => list.filter((s) => index.byId.has(s.id) && passes(index.byId.get(s.id)!, options))
  const lists = [keep(byKeyword), keep(byMeaning)]
  if (options.fusion === 'bayes') {
    const prior = options.prior
    const related = options.relation ? relationList(index, options.relation, options) : []
    const fused = bayesFusion(related.length ? [...lists, related] : lists, { prior: prior ? (id) => prior(index.byId.get(id)!) : undefined, trust: [undefined, undefined, RELATION_TRUST], missed: ['weakNo', 'weakNo', 'ignorance'], probability: [false, false, true] })
    return fused.slice(0, limit).map((f, i) => ({ rank: i + 1, score: f.score, keywordRank: f.ranks[0], meaningRank: f.ranks[1], relationRank: f.ranks[2] ?? null, chunk: index.byId.get(f.id)!, likelihood: f.likelihood, prior: f.prior, conflict: f.conflict }))
  }
  return reciprocalRankFusion(lists.map((list) => list.map((s) => s.id))).slice(0, limit).map((f, i) => ({ rank: i + 1, score: f.score, keywordRank: f.ranks[0], meaningRank: f.ranks[1], chunk: index.byId.get(f.id)! }))
}

export function linearScan(conversations: Conversation[], query: string, limit = 10): Chunk[] {
  const words = query.toLowerCase().match(/\w+/g) ?? []
  return onePerPerson(conversations)
    .flatMap((c) => chunksOf(c))
    .map((chunk) => ({ chunk, hits: words.filter((w) => chunk.text.toLowerCase().includes(w)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, limit)
    .map((x) => x.chunk)
}

export async function benchmark(index: ConversationIndex, queries: string[], rounds = 5): Promise<{ cold: Latency; warm: Latency }> {
  const cold: number[] = []
  for (const q of queries) {
    const t = performance.now()
    await search(index, q)
    cold.push(performance.now() - t)
  }
  const warm: number[] = []
  for (let r = 0; r < rounds; r++) {
    for (const q of queries) {
      const t = performance.now()
      await search(index, q)
      warm.push(performance.now() - t)
    }
  }
  return { cold: percentiles(cold), warm: percentiles(warm) }
}
