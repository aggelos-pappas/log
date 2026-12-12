export const MEMORY_TOPICS_LIMITS = { minTopics: 4, maxTopics: 24, minRegions: 2, maxRegions: 6, rounds: 25, samples: 6, nameWords: 4, nameChars: 40, embedBatch: 64, textChars: 200, askMs: 20_000, startMs: 60_000, context: 2048, maxTokens: 16, threads: 2, rebuildMs: 30 * 60_000, firstBuildMs: 20_000, missesBeforeWords: 3 } as const

export const MEMORY_TOPICS_STATE = { scope: 'memoryTopics', key: 'current' } as const

export interface MemoryTopicGroup {
  title: string
  summary: string
  topics: string[]
}

export interface MemoryTopics {
  rev: string
  builtAt: string
  namedBy: 'model' | 'words'
  topicOf: Record<string, string>
  groups: MemoryTopicGroup[]
}

export interface TopicNamer {
  name: (samples: readonly string[], kind: 'topic' | 'region') => Promise<string | null>
  stop: () => void
}

export interface MemoryTopicsDeps {
  embed: (texts: string[]) => Promise<Float32Array[]>
  namer: TopicNamer | null
  now: () => number
}
