import type { Database } from 'bun:sqlite'
import { assign, createActor, fromPromise, setup } from 'xstate'
import { biosToDescribe, describedAlready, recordDescription } from './client'
import { inputHashOf } from './helpers/config'
import { quoteIn } from './helpers/llm'
import { CLASSIFY_BATCH, DEFAULT_LIMIT, PROGRESS_EVERY, SPAN_MIN, UNKNOWN_ROLE } from './types'
import type { Classifier, ClassifierRow, DescribeOptions, DescribeReport, DescribeSubject, DescriberConfig, DescriptionInput, Labeller } from './types'

export interface DescribeRunInput {
  handle: Database
  config: DescriberConfig
  configPath: string
  configHash: string
  classifier: () => Classifier
  labeller: (() => Labeller) | null
  options: DescribeOptions
}

interface DescribeContext extends DescribeRunInput {
  subjects: DescribeSubject[]
  unsure: DescribeSubject[]
  report: DescribeReport
}

const now = (options: DescribeOptions) => (options.now ?? (() => new Date()))()

const say = (options: DescribeOptions, line: string) => options.log?.(`describe: ${line}`)

function emptyReport(input: DescribeRunInput): DescribeReport {
  return { config: input.configPath, configHash: input.configHash, read: 0, skipped: 0, described: 0, byClassifier: 0, byLlm: 0, unknown: 0, droppedQuotes: 0, roles: {}, timing: { classifierLoadMs: 0, classifyMs: 0, llmMs: 0, llmAsked: 0 }, secondsPerBio: 0, problem: null }
}

export function extractedOf(row: ClassifierRow, config: DescriberConfig, bio: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const field of Object.keys(config.extract)) {
    const span = (row.spans[field] ?? []).find((s) => s.confidence >= SPAN_MIN && quoteIn(s.text, bio))
    if (span) out[field] = span.text
  }
  return out
}

export function classifierDecision(row: ClassifierRow, subject: DescribeSubject, config: DescriberConfig): { sure: boolean; role: string; evidence: string | null; extracted: Record<string, string> } {
  const extracted = extractedOf(row, config, subject.bio)
  const evidence = (row.spans.roleEvidence ?? []).find((s) => quoteIn(s.text, subject.bio))?.text ?? Object.values(extracted)[0] ?? null
  const known = Boolean(row.role && row.role in config.labels)
  return { sure: known && row.score >= config.sureAbove && evidence !== null, role: known ? row.role! : UNKNOWN_ROLE, evidence, extracted }
}

function base(subject: DescribeSubject, input: DescribeRunInput): Pick<DescriptionInput, 'platform' | 'subject' | 'userId' | 'handle' | 'source' | 'configHash' | 'inputHash'> {
  return { platform: subject.platform, subject: subject.subject, userId: subject.userId, handle: subject.handle, source: subject.source, configHash: input.configHash, inputHash: inputHashOf(subject.bio) }
}

function keep(context: DescribeContext, input: DescriptionInput): void {
  const saved = recordDescription(context.handle, input, now(context.options))
  if (!saved.ok) {
    say(context.options, `not saved (${saved.problem})`)
    return
  }
  const r = context.report
  r.described++
  r.roles[input.role] = (r.roles[input.role] ?? 0) + 1
  if (input.role === UNKNOWN_ROLE) r.unknown++
}

async function readStage(context: DescribeContext): Promise<{ subjects: DescribeSubject[]; skipped: number; read: number }> {
  const all = biosToDescribe(context.handle, { limit: 0, who: context.options.who })
  const fresh = context.options.again ? all : all.filter((s) => {
    const held = describedAlready(context.handle, s)
    return !held || held.configHash !== context.configHash || held.inputHash !== inputHashOf(s.bio)
  })
  const subjects = fresh.slice(0, context.options.limit ?? DEFAULT_LIMIT)
  say(context.options, `${all.length} bio(s) in log.db, ${all.length - fresh.length} already described with this config, ${subjects.length} to describe now (config ${context.configHash})`)
  return { subjects, skipped: all.length - fresh.length, read: subjects.length }
}

async function classifyStage(context: DescribeContext): Promise<DescribeSubject[]> {
  const classifier = context.classifier()
  const unsure: DescribeSubject[] = []
  const started = performance.now()
  try {
    say(context.options, `step 1, the classifier (${classifier.model}) on ${context.config.threads} thread(s)`)
    for (let i = 0; i < context.subjects.length; i += CLASSIFY_BATCH * 4) {
      const batch = context.subjects.slice(i, i + CLASSIFY_BATCH * 4)
      const answer = await classifier.classify(batch.map((s) => s.bio), context.config)
      context.report.timing.classifyMs += answer.ms
      batch.forEach((subject, n) => {
        const row = answer.rows[n]
        const decided = row ? classifierDecision(row, subject, context.config) : null
        if (!decided?.sure || !row) {
          unsure.push(subject)
          return
        }
        context.report.byClassifier++
        keep(context, { ...base(subject, context), role: decided.role, extracted: decided.extracted, evidence: decided.evidence, score: row.score, describedBy: classifier.model, describedAt: now(context.options).toISOString() })
      })
      say(context.options, `classified ${Math.min(i + batch.length, context.subjects.length)}/${context.subjects.length}: ${context.report.byClassifier} sure, ${unsure.length} unsure so far`)
    }
  } finally {
    classifier.stop()
  }
  context.report.timing.classifierLoadMs = Math.max(0, performance.now() - started - context.report.timing.classifyMs)
  return unsure
}

async function askStage(context: DescribeContext): Promise<void> {
  if (!context.unsure.length) return
  if (!context.labeller) {
    say(context.options, `${context.unsure.length} unsure bio(s) saved as ${UNKNOWN_ROLE}: the LLM is off`)
    for (const subject of context.unsure) keep(context, { ...base(subject, context), role: UNKNOWN_ROLE, extracted: {}, evidence: null, score: 0, describedBy: 'classifier', describedAt: now(context.options).toISOString() })
    return
  }
  const labeller = context.labeller()
  try {
    say(context.options, `step 2, the LLM (${labeller.model}) on ${context.unsure.length} unsure bio(s), temperature 0, grammar-locked to ${Object.keys(context.config.labels).length} labels`)
    for (const [n, subject] of context.unsure.entries()) {
      const asked = await labeller.ask(subject.bio, context.config)
      context.report.timing.llmMs += asked.ms
      context.report.timing.llmAsked++
      const answer = asked.answer
      const quoted = answer && answer.role !== UNKNOWN_ROLE && quoteIn(answer.evidence, subject.bio)
      if (answer && answer.role !== UNKNOWN_ROLE && !quoted) context.report.droppedQuotes++
      const extracted = Object.fromEntries(Object.entries(answer?.extracted ?? {}).filter(([, v]) => quoteIn(v, subject.bio)))
      context.report.byLlm++
      keep(context, { ...base(subject, context), role: quoted ? answer!.role : UNKNOWN_ROLE, extracted: quoted ? extracted : {}, evidence: quoted ? answer!.evidence : null, score: quoted ? 1 : 0, describedBy: labeller.model, describedAt: now(context.options).toISOString() })
      if ((n + 1) % PROGRESS_EVERY === 0 || n + 1 === context.unsure.length) say(context.options, `LLM ${n + 1}/${context.unsure.length}, ${Math.round(context.report.timing.llmMs / (n + 1))} ms a bio, ${context.report.droppedQuotes} quote(s) not in the bio dropped`)
    }
  } finally {
    labeller.stop()
  }
}

export const describeMachine = setup({
  types: { context: {} as DescribeContext, input: {} as DescribeRunInput, output: {} as DescribeReport },
  actors: {
    read: fromPromise<{ subjects: DescribeSubject[]; skipped: number; read: number }, DescribeContext>(({ input }) => readStage(input)),
    classify: fromPromise<DescribeSubject[], DescribeContext>(({ input }) => classifyStage(input)),
    ask: fromPromise<void, DescribeContext>(({ input }) => askStage(input)),
  },
}).createMachine({
  id: 'describe',
  context: ({ input }) => ({ ...input, subjects: [], unsure: [], report: emptyReport(input) }),
  initial: 'reading',
  states: {
    reading: {
      invoke: {
        src: 'read',
        input: ({ context }) => context,
        onDone: [
          { guard: ({ event }) => event.output.subjects.length === 0, target: 'done', actions: assign({ report: ({ context, event }) => ({ ...context.report, skipped: event.output.skipped }) }) },
          { target: 'classifying', actions: assign({ subjects: ({ event }) => event.output.subjects, report: ({ context, event }) => ({ ...context.report, skipped: event.output.skipped, read: event.output.read }) }) },
        ],
        onError: { target: 'failed', actions: assign({ report: ({ context, event }) => ({ ...context.report, problem: String((event.error as Error)?.message ?? event.error) }) }) },
      },
    },
    classifying: {
      invoke: {
        src: 'classify',
        input: ({ context }) => context,
        onDone: { target: 'asking', actions: assign({ unsure: ({ event }) => event.output }) },
        onError: { target: 'failed', actions: assign({ report: ({ context, event }) => ({ ...context.report, problem: String((event.error as Error)?.message ?? event.error) }) }) },
      },
    },
    asking: {
      invoke: {
        src: 'ask',
        input: ({ context }) => context,
        onDone: 'done',
        onError: { target: 'failed', actions: assign({ report: ({ context, event }) => ({ ...context.report, problem: String((event.error as Error)?.message ?? event.error) }) }) },
      },
    },
    done: { type: 'final' },
    failed: { type: 'final' },
  },
  output: ({ context }) => {
    const t = context.report.timing
    return { ...context.report, secondsPerBio: context.report.described ? (t.classifyMs + t.llmMs) / 1000 / context.report.described : 0 }
  },
})

export function runDescribe(input: DescribeRunInput): Promise<DescribeReport> {
  return new Promise((resolve) => {
    const actor = createActor(describeMachine, { input })
    actor.subscribe({ complete: () => resolve(actor.getSnapshot().output as DescribeReport) })
    actor.start()
  })
}
