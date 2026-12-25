#!/usr/bin/env bun
import '../../src/config/userEnv/autoload.ts'
import { defaultDbPath, openDatabase } from '../../src/storage/schema/index'
import { factStream } from '../../src/people/facts/index'
import { botBackfillStream, defaultBotSources } from '../../src/people/bots/index'
import { indexStream } from '../../src/indexPass/index'
import { runGraphOwner, startGraphOwner } from '../../src/relate/owner/index'
import { codeStamp } from '../../src/mcp/freshness/client'
import { findItems, logMapOf, LOG_MAP_LIMITS } from '../../src/memory/map/index'
import { fileURLToPath } from 'node:url'
import { buildMemoryTopics, llamaNamer, MEMORY_TOPICS_LIMITS, memoryStamp, storedTopics } from '../../src/memory/topics/index'
import { localEmbedder } from '../../src/search/conversations/helpers/embed'

const stamp = () => new Date().toISOString()
let stopped = false
process.on('SIGTERM', () => { stopped = true })
process.on('SIGINT', () => { stopped = true })
const log = (line: string) => console.log(`${stamp()} ${line}`)
const handle = openDatabase(defaultDbPath())
const repo = fileURLToPath(new URL('../../', import.meta.url))
const words = (value: unknown, most: number) => String(value ?? '').trim().slice(0, most)
const routes = {
  logMap: async (body: Record<string, unknown>) => logMapOf(handle, { query: words(body.query, LOG_MAP_LIMITS.query) || null, find: words(body.find, LOG_MAP_LIMITS.query) || null, limit: typeof body.limit === 'number' ? body.limit : null }),
  memoryFind: async (body: Record<string, unknown>) => findItems(handle, words(body.words, LOG_MAP_LIMITS.query), Math.min(Number(body.most) || LOG_MAP_LIMITS.items, LOG_MAP_LIMITS.maxItems)),
}
setTimeout(() => { try { logMapOf(handle, { query: null, limit: LOG_MAP_LIMITS.maxItems }) } catch {} }, 1500)
let topicsRunning = false
const nameTopics = async () => {
  if (topicsRunning || stopped) return
  topicsRunning = true
  const embedder = localEmbedder()
  try {
    const stamp = memoryStamp(logMapOf(handle, { query: null, limit: LOG_MAP_LIMITS.maxItems }).items)
    if (storedTopics(handle)?.rev === stamp) return
    const built = await buildMemoryTopics(handle, { embed: (texts) => embedder.embed(texts), namer: llamaNamer(), now: () => Date.now() })
    if (built) log(`memory topics: ${built.groups.length} regions, ${Object.keys(built.topicOf).length} memories, named by ${built.namedBy}`)
  } catch (error) {
    log(`memory topics: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    embedder.stop?.()
    topicsRunning = false
  }
}
setTimeout(() => void nameTopics(), MEMORY_TOPICS_LIMITS.firstBuildMs)
setInterval(() => void nameTopics(), MEMORY_TOPICS_LIMITS.rebuildMs)
const bots = botBackfillStream(handle, { log, sources: () => defaultBotSources({ handle }) })
const outcome = await runGraphOwner({ dbPath: defaultDbPath(), log, stopped: () => stopped, facts: factStream(handle, { log }), pass: indexStream(handle, { log }), bots, codeStamp: () => codeStamp(repo), root: repo, routes })
console.log(`${stamp()} graph owner: ${outcome.ok ? `stopped (${outcome.reason}) after ${outcome.batches} batches` : `${outcome.code}: ${outcome.reason}`}`)
if (outcome.ok && outcome.reason === 'new code') console.log(`${stamp()} graph owner: started pid ${startGraphOwner(repo, defaultDbPath())} on the new code`)
process.exit(outcome.ok ? 0 : outcome.code === 'graphOwnerRunning' ? 3 : 1)
