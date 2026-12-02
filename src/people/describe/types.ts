export const DESCRIBE_CONFIG_FILE = 'describer.yaml'

export const UNKNOWN_ROLE = 'unknown'

export const CLASSIFIER_MODEL_KEY = 'facts'

export const LLM_MODEL_KEY = 'describe'

export const RUNTIME_MODEL_KEY = 'llamaCpp'

export const CLASSIFY_BATCH = 8

export const CLASSIFY_THRESHOLD = 0.3

export const SPAN_MIN = 0.4

export const CLASSIFY_START_MS = 120_000

export const CLASSIFY_ASK_MS = 300_000

export const LLM_START_MS = 180_000

export const LLM_ASK_MS = 120_000

export const LLM_MAX_TOKENS = 160

export const LLM_CONTEXT = 2048

export const BIO_MAX_CHARS = 600

export const DEFAULT_LIMIT = 200

export const PROGRESS_EVERY = 10

export const DESCRIBE_SOURCES = ['bio'] as const

export type DescribeSource = (typeof DESCRIBE_SOURCES)[number]

export interface DescriberConfig {
  labels: Record<string, string>
  extract: Record<string, string>
  sureAbove: number
  threads: number
  llm: boolean
  groups: Record<string, string[]>
}

export const DEFAULT_DESCRIBER_CONFIG: DescriberConfig = {
  labels: {
    saasFounder: 'builds and sells their own software product or app',
    agencyOwner: 'does the work for clients as a service, like an agency, freelancer or consultant',
    sellsOnline: 'sells physical products or a consumer brand: an online store, ecommerce, a product line',
    coachCreator: 'teaches or makes content: courses, coaching, a newsletter, a community, videos or tips',
    employee: "has a job title at someone else's company: head of, VP, engineer at, CMO at, partner at",
    beginner: 'learning or just starting out, no business yet',
  },
  extract: {
    businessName: 'the name of the company, product or brand they run',
    website: 'a website or link',
  },
  sureAbove: 0.6,
  threads: 4,
  llm: true,
  groups: { business: ['saasFounder', 'agencyOwner', 'sellsOnline', 'coachCreator'] },
}

export interface DescribeSubject {
  platform: string
  subject: string
  userId: string | null
  handle: string | null
  bio: string
  source: DescribeSource
}

export interface ClassifierSpan {
  text: string
  confidence: number
}

export interface ClassifierRow {
  role: string | null
  score: number
  spans: Record<string, ClassifierSpan[]>
}

export interface Classifier {
  model: string
  classify(texts: string[], config: DescriberConfig): Promise<{ rows: ClassifierRow[]; ms: number }>
  stop(): void
}

export interface LlmAnswer {
  role: string
  extracted: Record<string, string>
  evidence: string
}

export interface Labeller {
  model: string
  ask(bio: string, config: DescriberConfig): Promise<{ answer: LlmAnswer | null; ms: number; raw: string }>
  stop(): void
}

export interface DescriptionInput {
  platform: string
  subject: string
  userId: string | null
  handle: string | null
  role: string
  extracted: Record<string, string>
  evidence: string | null
  source: DescribeSource
  score: number
  describedBy: string
  configHash: string
  inputHash: string
  describedAt: string
}

export interface DescriptionRow extends DescriptionInput {
  personId: string | null
  stale: boolean
}

export interface DescribeOptions {
  limit?: number
  again?: boolean
  llm?: boolean
  threads?: number
  who?: { platform: string; userId: string }[]
  now?: () => Date
  log?: (line: string) => void
}

export interface DescribeTiming {
  classifierLoadMs: number
  classifyMs: number
  llmMs: number
  llmAsked: number
}

export interface DescribeReport {
  config: string
  configHash: string
  read: number
  skipped: number
  described: number
  byClassifier: number
  byLlm: number
  unknown: number
  droppedQuotes: number
  roles: Record<string, number>
  timing: DescribeTiming
  secondsPerBio: number
  problem: string | null
}

export interface LabelledOptions {
  labels?: string[]
  group?: string
  followsMe?: boolean
  notMessaged?: boolean
  limit?: number
  includeStale?: boolean
}
