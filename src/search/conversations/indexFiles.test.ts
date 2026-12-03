import { afterAll, describe, expect, test } from 'bun:test'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { hashEmbedder, INDEX_BUSY, INDEX_DAMAGED, indexReadable, openIndex, search, updateIndex, withIndexLock, writeFileAtomic } from './index'
import type { Conversation } from './index'
import { embedConversations } from '../../indexPass/helpers/search'

const root = mkdtempSync(join(tmpdir(), 'indexFiles'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const convo = (id: string, who: string, lines: string[]): Conversation => ({
  platform: 'discord',
  account: 'someAccount',
  conversationId: id,
  box: 'inbox',
  with: [who],
  messages: lines.map((text, i) => ({ id: `${id}m${i}`, at: `2026-10-0${i + 1}T00:00:00Z`, from: i % 2 ? null : who, fromMe: i % 2 === 1, text })),
})

const corpus = [convo('a', 'personA', ['the invoice for the landing page is due friday', 'sent it over']), convo('b', 'personB', ['can you build the chatbot', 'yes for five hundred'])]

const tear = (file: string) => appendFileSync(file, Buffer.alloc(64))

describe('a torn index heals instead of failing every search', () => {
  test('a chunks.json padded with NUL bytes is named, with the command that repairs it', async () => {
    const dir = join(root, 'named')
    await updateIndex(corpus, hashEmbedder(), dir)
    tear(join(dir, 'chunks.json'))
    expect(indexReadable(dir)).toBe(false)
    const failure = await openIndex(hashEmbedder(), dir).then(() => null, (error: { code?: string; message: string }) => error)
    expect(failure?.code).toBe(INDEX_DAMAGED)
    expect(failure?.message).toContain('chunks.json')
    expect(failure?.message).toContain('log search index --saved --rebuild')
  })

  test('updateIndex rebuilds over a torn bm25 vocabulary and the search works again', async () => {
    const dir = join(root, 'update')
    await updateIndex(corpus, hashEmbedder(), dir)
    tear(join(dir, 'bm25', 'vocab.json'))
    const healed = await updateIndex(corpus, hashEmbedder(), dir)
    expect(healed.rebuilt).toBe(true)
    const index = await openIndex(hashEmbedder(), dir)
    const hits = await search(index, 'invoice landing page')
    await index.close()
    expect(hits[0].chunk.with).toEqual(['personA'])
  })

  test('the index pass starts over from a torn chunks.json and leaves a readable index', async () => {
    const dir = join(root, 'stage')
    await embedConversations(corpus, hashEmbedder(), dir)
    tear(join(dir, 'chunks.json'))
    const report = await embedConversations(corpus, hashEmbedder(), dir)
    expect(report.created).toBe(true)
    expect(indexReadable(dir)).toBe(true)
    const index = await openIndex(hashEmbedder(), dir)
    const hits = await search(index, 'chatbot five hundred')
    await index.close()
    expect(hits[0].chunk.with).toEqual(['personB'])
  })
})

describe('writes are whole and one at a time', () => {
  test('an atomic write replaces the file and leaves no temp file behind', () => {
    const dir = join(root, 'atomic')
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'chunks.json')
    writeFileSync(file, JSON.stringify(Array.from({ length: 200 }, (_, i) => ({ i, text: 'a longer older file' }))))
    writeFileAtomic(file, '[]')
    expect(readFileSync(file, 'utf8')).toBe('[]')
    expect(readdirSync(dir)).toEqual(['chunks.json'])
  })

  test('a second writer waits for the lock and gives up with a busy code', async () => {
    const dir = join(root, 'locked')
    let release: () => void = () => {}
    const holding = withIndexLock(dir, () => new Promise<void>((resolve) => (release = resolve)))
    await Bun.sleep(20)
    const second = await withIndexLock(dir, async () => 'ran', 300).then(
      () => null,
      (error: { code?: string }) => error.code,
    )
    expect(second).toBe(INDEX_BUSY)
    release()
    await holding
    expect(existsSync(`${dir}.lock`)).toBe(false)
    expect(await withIndexLock(dir, async () => 'ran')).toBe('ran')
  })

  test('a lock left by a process that is gone is taken over', async () => {
    const dir = join(root, 'stale')
    writeFileSync(`${dir}.lock`, `999999999 ${new Date().toISOString()}`)
    expect(await withIndexLock(dir, async () => 'ran', 300)).toBe('ran')
  })
})
