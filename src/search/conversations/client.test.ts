import { afterAll, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { benchmark, buildIndex, chunksOf, hashEmbedder, loadConversations, openIndex, percentiles, reciprocalRankFusion, saveConversations, search, updateIndex, withSiblingNames } from './index'
import type { Conversation } from './index'
import { FRESH_DB_MS } from '../../../scripts/tests/timeouts.ts'

const dir = mkdtempSync(join(tmpdir(), 'convSearch'))
afterAll(() => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch {
  }
})

const convo = (id: string, who: string, lines: [boolean, string][]): Conversation => ({
  platform: 'twitter',
  account: 'xAccount',
  conversationId: id,
  box: 'inbox',
  with: [who],
  messages: lines.map(([fromMe, text], i) => ({ id: `${id}m${i}`, at: `2026-10-0${(i % 9) + 1}T00:00:00Z`, from: fromMe ? null : who, fromMe, text })),
})

const corpus = [
  convo('a', 'handle_t3', [[false, 'what were you looking for from telnyx partnership or product use'], [true, 'an affiliate deal for the content'], [false, 'we run a referral program with a percent fee']]),
  convo('b', 'handle_z1', [[false, 'where are you based would love to interview you for a gtme role'], [true, 'vietnam fully remote']]),
  convo('c', 'jeffrey_ho', [[false, 'how good is the enrichment from treg for pool companies'], [true, 'finds the owner not the office']]),
]

describe('conversation search', () => {
  test('chunks keep who said what and overlap', () => {
    const chunks = chunksOf(convo('x', 'bob', [[false, '1'], [true, '2'], [false, '3'], [true, '4'], [false, '5'], [true, '6']]), 4, 1)
    expect(chunks.length).toBe(2)
    expect(chunks[0].text).toContain('@bob: 1')
    expect(chunks[0].text).toContain('@xAccount: 2')
    expect(chunks[1].messageIds[0]).toBe('xm3')
  })

  test('reciprocal rank fusion rewards agreement', () => {
    const fused = reciprocalRankFusion([['a', 'b', 'c'], ['b', 'a']])
    expect(fused.map((f) => f.id).slice(0, 2).sort()).toEqual(['a', 'b'])
    expect(fused.find((f) => f.id === 'c')!.ranks).toEqual([3, null])
  })

  test('percentiles', () => {
    expect(percentiles([5, 1, 3, 2, 4])).toEqual({ p50: 3, p95: 5, p99: 5, runs: 5 })
  })

  test('saves and loads conversations', () => {
    expect(saveConversations(corpus, join(dir, 'raw'))).toBe(3)
    expect(loadConversations(join(dir, 'raw')).map((c) => c.conversationId).sort()).toEqual(['a', 'b', 'c'])
  }, FRESH_DB_MS)

  test('hybrid search finds by keyword and filters by person', async () => {
    const embedder = hashEmbedder()
    const built = await buildIndex(corpus, embedder, join(dir, 'index.db'))
    expect(built.chunks).toBe(3)
    const index = await openIndex(embedder, join(dir, 'index.db'))
    try {
      const hits = await search(index, 'referral fee telnyx', { limit: 3 })
      expect(hits[0].chunk.conversationId).toBe('a')
      expect(hits[0].keywordRank).toBe(1)
      const zach = await search(index, 'role', { with: '@handle_z1' })
      expect(zach.every((h) => h.chunk.with.includes('handle_z1'))).toBe(true)
      const bench = await benchmark(index, ['treg enrichment', 'interview role'], 2)
      expect(bench.warm.runs).toBe(4)
    } finally {
      await index.close()
    }
  })
})

describe('updating the index with only what changed', () => {
  test('a new message embeds only its chunk, the same read again embeds nothing, and a search finds it', async () => {
    const at = join(dir, 'incremental.db')
    const embedder = hashEmbedder()
    const first = await updateIndex(corpus, embedder, at)
    expect(first.rebuilt).toBe(true)
    const again = await updateIndex(corpus, embedder, at)
    expect(again).toMatchObject({ embedded: 0, removed: 0, rebuilt: false })
    const grown = [corpus[0], corpus[1], convo('c', 'jeffrey_ho', [[false, 'how good is the enrichment from treg for pool companies'], [true, 'finds the owner not the office'], [false, 'sending the pool owners list over tonight']])]
    const updated = await updateIndex(grown, embedder, at)
    expect(updated.rebuilt).toBe(false)
    expect(updated.embedded).toBe(1)
    expect(updated.chunks).toBe(first.chunks)
    const index = await openIndex(embedder, at)
    const hits = await search(index, 'pool owners list')
    await index.close()
    expect(hits[0].chunk.with).toEqual(['jeffrey_ho'])
    expect(hits[0].chunk.text).toContain('sending the pool owners list over tonight')
  })
})

describe('an X chat copy saved without a name takes the name of its other copy', () => {
  test('the old DM copy of a person is named from their X Chat copy, so the owner side of it is found by their handle', () => {
    const copies: Conversation[] = [
      { platform: 'twitter', account: 'a', conversationId: '20891065-1974596626342686720', box: 'inbox', with: [], messages: [{ id: '1', at: '2026-11-02T19:18:00Z', from: null, fromMe: true, text: 'thats the whole avengers thing' }] },
      { platform: 'twitter', account: 'a', conversationId: '20891065:1974596626342686720', box: 'xchat', with: ['Handle_N1_L'], messages: [] },
      { platform: 'twitter', account: 'b', conversationId: '20891065-1974596626342686720', box: 'inbox', with: [], messages: [] },
    ]
    const named = withSiblingNames(copies)
    expect(named[0].with).toEqual(['Handle_N1_L'])
    expect(named[2].with).toEqual([])
  })
})

describe('the index lives in log.db, a chunk and its vector in one row', () => {
  test('each row holds the chunk text and its vector, and no index folder is written', async () => {
    const at = join(dir, 'rows.db')
    const embedder = hashEmbedder()
    await updateIndex(corpus, embedder, at)
    const handle = new Database(at)
    const rows = handle.prepare('SELECT id, text, model, length(vector) AS bytes FROM searchChunks ORDER BY id').all() as { id: string; text: string; model: string; bytes: number }[]
    handle.close()
    expect(rows.map((r) => r.id)).toEqual(['twitter:xAccount:a:0', 'twitter:xAccount:b:0', 'twitter:xAccount:c:0'])
    expect(rows.every((r) => r.text.length > 0 && r.model === 'hash' && r.bytes === embedder.dimensions * 4)).toBe(true)
    expect(readdirSync(dir).filter((name) => name.startsWith('rows') && !name.startsWith('rows.db'))).toEqual([])
  })

  test('a run that stops halfway leaves a smaller working index, and the next run embeds only the rest', async () => {
    const at = join(dir, 'halfway.db')
    let calls = 0
    const inner = hashEmbedder()
    const failing = { ...inner, embed: async (texts: string[]) => {
      calls++
      if (calls === 2) throw new Error('stopped')
      return inner.embed(texts)
    } }
    await expect(updateIndex(corpus, failing, at, 1)).rejects.toThrow('stopped')
    const partial = await openIndex(inner, at)
    expect(partial.chunks.length).toBe(1)
    expect((await search(partial, 'referral fee telnyx'))[0].chunk.conversationId).toBe('a')
    const resumed = await updateIndex(corpus, inner, at, 1)
    expect(resumed).toMatchObject({ embedded: 2, removed: 0, rebuilt: false })
    expect((await openIndex(inner, at)).chunks.length).toBe(3)
  })

  test('a chat that is gone loses its rows, and its words stop matching', async () => {
    const at = join(dir, 'gone.db')
    const embedder = hashEmbedder()
    await updateIndex(corpus, embedder, at)
    const smaller = await updateIndex(corpus.slice(0, 2), embedder, at)
    expect(smaller).toMatchObject({ embedded: 0, removed: 1 })
    const hits = await search(await openIndex(embedder, at), 'enrichment treg pool')
    expect(hits.every((h) => h.keywordRank === null && h.chunk.conversationId !== 'c')).toBe(true)
  })
})
