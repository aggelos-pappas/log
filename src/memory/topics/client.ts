import type { Database } from 'bun:sqlite'
import { getState, putState } from '../../storage/state/index'
import { logMapOf } from '../map/client'
import { FACT_TOPICS, LOG_MAP_LIMITS } from '../map/types'
import type { LogMapItem } from '../map/types'
import { clusterCount, kMeans, nearest, normalized } from './helpers/cluster'
import { wordsName } from './helpers/namer'
import { MEMORY_TOPICS_LIMITS, MEMORY_TOPICS_STATE } from './types'
import type { MemoryTopicGroup, MemoryTopics, MemoryTopicsDeps } from './types'

const textOf = (item: LogMapItem): string => (item.kind === 'fact' ? `${FACT_TOPICS[item.slot ?? ''] ?? 'Fact'}: ${item.title}` : `${item.title}. ${item.preview}`).replace(/\s+/g, ' ').slice(0, MEMORY_TOPICS_LIMITS.textChars)

export const memoryStamp = (items: readonly LogMapItem[]): string => `${items.length}:${items.reduce((max, item) => ((item.at ?? '') > max ? (item.at ?? '') : max), '')}`

export function storedTopics(handle: Database): MemoryTopics | null {
  try {
    return getState<MemoryTopics>(MEMORY_TOPICS_STATE.scope, MEMORY_TOPICS_STATE.key, {}, handle)?.body ?? null
  } catch {
    return null
  }
}

export async function buildMemoryTopics(handle: Database, deps: MemoryTopicsDeps): Promise<MemoryTopics | null> {
  const map = logMapOf(handle, { query: null, limit: LOG_MAP_LIMITS.maxItems })
  const items = map.items
  if (items.length < MEMORY_TOPICS_LIMITS.minTopics * 2) return null
  const texts = items.map(textOf)
  const vectors: Float32Array[] = []
  for (let i = 0; i < texts.length; i += MEMORY_TOPICS_LIMITS.embedBatch) vectors.push(...(await deps.embed(texts.slice(i, i + MEMORY_TOPICS_LIMITS.embedBatch))).map(normalized))
  const topicCount = clusterCount(items.length, MEMORY_TOPICS_LIMITS.minTopics, MEMORY_TOPICS_LIMITS.maxTopics)
  const topics = kMeans(vectors, topicCount, MEMORY_TOPICS_LIMITS.rounds)
  let misses = 0
  let modelNamed = 0
  const ask = async (samples: string[], kind: 'topic' | 'region'): Promise<string | null> => (deps.namer && misses < MEMORY_TOPICS_LIMITS.missesBeforeWords ? await deps.namer.name(samples, kind).catch(() => null) : null)
  const nameOf = async (samples: string[], kind: 'topic' | 'region'): Promise<string> => {
    const named = (await ask(samples, kind)) ?? (await ask(samples, kind))
    if (named) {
      misses = 0
      modelNamed++
      return named
    }
    misses++
    return wordsName(samples)
  }
  const topicNames: string[] = []
  const members: number[][] = topics.centres.map((_, index) => topics.assignment.flatMap((each, at) => (each === index ? [at] : [])))
  for (let index = 0; index < topics.centres.length; index++) {
    const samples = nearest(vectors, members[index], topics.centres[index], MEMORY_TOPICS_LIMITS.samples).map((at) => texts[at])
    topicNames.push(samples.length ? await nameOf(samples, 'topic') : '')
  }
  const live = topics.centres.flatMap((_, index) => (members[index].length && topicNames[index] ? [index] : []))
  const regionCount = Math.min(live.length, clusterCount(live.length * 2, MEMORY_TOPICS_LIMITS.minRegions, MEMORY_TOPICS_LIMITS.maxRegions))
  const regions = kMeans(live.map((index) => topics.centres[index]), regionCount, MEMORY_TOPICS_LIMITS.rounds)
  const byTitle = new Map<string, { names: Set<string>; count: number }>()
  const titles = new Map<string, string>()
  for (let region = 0; region < regions.centres.length; region++) {
    const inside = live.filter((_, at) => regions.assignment[at] === region)
    if (!inside.length) continue
    const names = inside.map((index) => topicNames[index])
    const count = inside.reduce((sum, index) => sum + members[index].length, 0)
    const title = inside.length === 1 ? names[0] : await nameOf([...new Set(names)], 'region')
    const known = byTitle.get(title.toLowerCase()) ?? { names: new Set<string>(), count: 0 }
    for (const name of names) known.names.add(name)
    known.count += count
    byTitle.set(title.toLowerCase(), known)
    titles.set(title.toLowerCase(), titles.get(title.toLowerCase()) ?? title)
  }
  const claimed = new Set<string>()
  const groups: MemoryTopicGroup[] = [...byTitle].map(([key, { names, count }]) => {
    const topicList = [...names].filter((name) => !claimed.has(name))
    for (const name of topicList) claimed.add(name)
    return { title: titles.get(key) ?? key, summary: `${topicList.slice(0, 4).join(', ')}${topicList.length > 4 ? ' and more' : ''}: ${count} ${count === 1 ? 'memory' : 'memories'}`, topics: topicList }
  }).filter((group) => group.topics.length)
  deps.namer?.stop()
  const topicOf: Record<string, string> = {}
  items.forEach((item, at) => {
    const name = topicNames[topics.assignment[at]]
    if (name) topicOf[item.id] = name
  })
  const built: MemoryTopics = { rev: memoryStamp(items), builtAt: new Date(deps.now()).toISOString(), namedBy: modelNamed ? 'model' : 'words', topicOf, groups }
  putState(MEMORY_TOPICS_STATE.scope, MEMORY_TOPICS_STATE.key, built, deps.now(), handle)
  return built
}
