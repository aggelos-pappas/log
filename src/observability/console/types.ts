export const MODEL_PROVIDERS = ['subq', 'jev', 'local'] as const

export type ModelProvider = (typeof MODEL_PROVIDERS)[number]

export type ConsoleAction = { tool: string; platform: string; effect: string; fills: string | null }

export type ConsoleEvent = {
  id: string
  type: 'event' | 'inference'
  time: number
  status: 'recorded' | 'succeeded' | 'failed' | 'unknown'
  kind: string
  model: string | null
  provider: ModelProvider | null
  purpose: string | null
  about: string | null
  by: 'you' | 'log' | 'them' | null
  action: { tool: string; effect: string; fills: string | null } | null
  platform: string | null
  durationMs: number | null
  usage: { type: 'tokens'; input: number; output: number } | { type: 'balance'; amount: number } | null
}

export type ConsoleEventPage = { schemaVersion: 1; source: 'workspace'; generatedAt: string; events: ConsoleEvent[] }

export type ConsoleDatabase = { prepare: (sql: string) => { all: (...params: (string | number)[]) => unknown[] } }
