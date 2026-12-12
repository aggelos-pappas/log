import { fileURLToPath } from 'node:url'
import { localRunAttrs, modelByKey } from '../../../models/manifest/index'
import { timed } from '../../../observability/timing/index'
import { placeOf } from '../../../models/store/index'
import { CLASSIFIER_MODEL_KEY, CLASSIFY_ASK_MS, CLASSIFY_BATCH, CLASSIFY_START_MS, CLASSIFY_THRESHOLD } from '../types'
import type { Classifier, ClassifierRow, DescriberConfig } from '../types'
import { lineWorker, WorkerUnavailable } from './workers'
import type { Launch } from './workers'

export const CLASSIFY_PATH = fileURLToPath(new URL('../../../../python/describe/classify.py', import.meta.url))

export function modelHashOf(key: 'facts' | 'describe'): string {
  const model = modelByKey(key)
  const file = model.files.find((f) => f.sha256 && f.size === Math.max(...model.files.map((x) => x.size)))
  return `${model.id}@${(file?.sha256 ?? model.revision).slice(0, 12)}`
}

export function gliner2Classifier(threads: number, modelDir: string | null = placeOf(modelByKey(CLASSIFIER_MODEL_KEY)), python: string = process.env.LOG_PYTHON || 'python', launch?: Launch): Classifier {
  if (!modelDir) throw new WorkerUnavailable('describerUnavailable: no place for the classifier model; log models --fetch fetches it')
  const worker = lineWorker('the describer classifier', python, [CLASSIFY_PATH, modelDir], { LOG_DESCRIBE_THREADS: String(threads) }, CLASSIFY_START_MS, launch)
  return {
    model: `classifier@${modelHashOf(CLASSIFIER_MODEL_KEY)}`,
    async classify(texts: string[], config: DescriberConfig) {
      if (!texts.length) return { rows: [], ms: 0 }
      const answer = await timed('inference', () => worker.ask({ texts, labels: config.labels, extract: config.extract, batchSize: CLASSIFY_BATCH, threshold: CLASSIFY_THRESHOLD }, CLASSIFY_ASK_MS), localRunAttrs(modelByKey(CLASSIFIER_MODEL_KEY).id))
      if (!answer.ok || !Array.isArray(answer.rows)) throw new WorkerUnavailable(`describerUnavailable: ${String(answer.error ?? 'the classifier gave no rows')}`)
      return { rows: answer.rows as ClassifierRow[], ms: Number(answer.ms ?? 0) }
    },
    stop: worker.stop,
  }
}
