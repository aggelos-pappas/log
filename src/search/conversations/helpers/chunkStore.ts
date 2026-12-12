import type { Database } from 'bun:sqlite'
import type { Chunk, Place } from '../types'
import type { Scored } from './fuse'

type ChunkRow = { id: string; platform: string; account: string; conversationId: string; withWho: string; place: string | null; at: string | null; messageIds: string; text: string }

export interface HeldChunk {
  text: string
  model: string
  width: number
  label: string
}

export interface VectorMatrix {
  ids: string[]
  width: number
  values: Float32Array
  norms: Float32Array
}

const CHUNK_COLUMNS = 'id, platform, account, conversationId, withWho, place, at, messageIds, text'

export function chunkBytes(vector: Float32Array): Uint8Array {
  return new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength)
}

export function chunkLabel(chunk: { with: string[]; place?: Place; at: string | null; messageIds: string[] }): string {
  return JSON.stringify([chunk.with, chunk.place ?? null, chunk.at, chunk.messageIds])
}

function chunkOfRow(row: ChunkRow): Chunk {
  const place = row.place ? (JSON.parse(row.place) as Place) : undefined
  return { id: row.id, platform: row.platform, account: row.account, conversationId: row.conversationId, with: JSON.parse(row.withWho) as string[], ...(place ? { place } : {}), at: row.at, messageIds: JSON.parse(row.messageIds) as string[], text: row.text }
}

export function storedChunks(handle: Database, model: string): Chunk[] {
  return (handle.prepare(`SELECT ${CHUNK_COLUMNS} FROM searchChunks WHERE model = ? ORDER BY rowId`).all(model) as ChunkRow[]).map(chunkOfRow)
}

export function chunkCount(handle: Database, model?: string): number {
  const row = (model ? handle.prepare('SELECT COUNT(*) AS n FROM searchChunks WHERE model = ?').get(model) : handle.prepare('SELECT COUNT(*) AS n FROM searchChunks').get()) as { n: number }
  return row.n
}

type HeldRow = ChunkRow & { model: string; bytes: number }

function heldOfRows(rows: HeldRow[]): Map<string, HeldChunk> {
  return new Map(rows.map((r) => [r.id, { text: r.text, model: r.model, width: r.bytes / 4, label: chunkLabel(chunkOfRow(r)) }]))
}

export function heldChunks(handle: Database): Map<string, HeldChunk> {
  return heldOfRows(handle.prepare(`SELECT ${CHUNK_COLUMNS}, model, length(vector) AS bytes FROM searchChunks`).all() as HeldRow[])
}

export function heldChunksOf(handle: Database, chats: readonly { platform: string; account: string; conversationId: string }[]): Map<string, HeldChunk> {
  const read = handle.prepare(`SELECT ${CHUNK_COLUMNS}, model, length(vector) AS bytes FROM searchChunks WHERE platform = ? AND account = ? AND conversationId = ?`)
  return heldOfRows(chats.flatMap((c) => read.all(c.platform, c.account, c.conversationId) as HeldRow[]))
}

export function putChunks(handle: Database, model: string, chunks: readonly Chunk[], vectors: readonly Float32Array[]): void {
  const write = handle.prepare(
    'INSERT INTO searchChunks (id, platform, account, conversationId, withWho, place, at, messageIds, text, model, vector) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET platform = excluded.platform, account = excluded.account, conversationId = excluded.conversationId, withWho = excluded.withWho, place = excluded.place, at = excluded.at, messageIds = excluded.messageIds, text = excluded.text, model = excluded.model, vector = excluded.vector',
  )
  handle.transaction(() => {
    chunks.forEach((c, i) => write.run(c.id, c.platform, c.account, c.conversationId, JSON.stringify(c.with), c.place ? JSON.stringify(c.place) : null, c.at, JSON.stringify(c.messageIds), c.text, model, chunkBytes(vectors[i])))
  })()
}

export function relabelChunks(handle: Database, chunks: readonly Chunk[]): void {
  if (!chunks.length) return
  const write = handle.prepare('UPDATE searchChunks SET withWho = ?, place = ?, at = ?, messageIds = ? WHERE id = ?')
  handle.transaction(() => {
    for (const c of chunks) write.run(JSON.stringify(c.with), c.place ? JSON.stringify(c.place) : null, c.at, JSON.stringify(c.messageIds), c.id)
  })()
}

export function dropChunks(handle: Database, ids: readonly string[]): void {
  if (!ids.length) return
  const remove = handle.prepare('DELETE FROM searchChunks WHERE id = ?')
  handle.transaction(() => {
    for (const id of ids) remove.run(id)
  })()
}

export function keywordMatches(handle: Database, model: string, query: string, limit: number): Scored[] {
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [])]
  if (!terms.length) return []
  const rows = handle
    .prepare('SELECT c.id AS id, -searchChunksText.rank AS score FROM searchChunksText JOIN searchChunks c ON c.rowId = searchChunksText.rowid WHERE searchChunksText MATCH ? AND c.model = ? ORDER BY searchChunksText.rank LIMIT ?')
    .all(terms.map((t) => `"${t}"`).join(' OR '), model, limit) as Scored[]
  return rows.filter((r) => r.score > 0)
}

export function vectorMatrix(handle: Database, model: string, width: number): VectorMatrix {
  const rows = handle.prepare('SELECT id, vector FROM searchChunks WHERE model = ? AND length(vector) = ?').all(model, width * 4) as { id: string; vector: Uint8Array }[]
  const values = new Float32Array(rows.length * width)
  const norms = new Float32Array(rows.length)
  rows.forEach((row, n) => {
    const bytes = row.vector
    const vector = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    values.set(vector, n * width)
    let sum = 0
    for (let i = 0; i < width; i++) sum += vector[i] * vector[i]
    norms[n] = Math.sqrt(sum)
  })
  return { ids: rows.map((r) => r.id), width, values, norms }
}

export function meaningMatches(matrix: VectorMatrix, vector: Float32Array, limit: number): Scored[] {
  if (vector.length !== matrix.width) return []
  let norm = 0
  for (let i = 0; i < vector.length; i++) norm += vector[i] * vector[i]
  norm = Math.sqrt(norm)
  if (!norm) return []
  const scored: Scored[] = []
  for (let n = 0; n < matrix.ids.length; n++) {
    if (!matrix.norms[n]) continue
    const from = n * matrix.width
    let dot = 0
    for (let i = 0; i < matrix.width; i++) dot += matrix.values[from + i] * vector[i]
    scored.push({ id: matrix.ids[n], score: dot / (matrix.norms[n] * norm) })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}
