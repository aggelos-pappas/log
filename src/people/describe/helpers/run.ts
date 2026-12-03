import type { Database } from 'bun:sqlite'
import { modelByKey, modelPin } from '../../../models/manifest/index'
import { runDescribe } from '../machine'
import { CLASSIFIER_MODEL_KEY, LLM_MODEL_KEY, RUNTIME_MODEL_KEY } from '../types'
import type { Classifier, DescribeOptions, DescribeReport, DescriberConfig, Labeller } from '../types'
import { gliner2Classifier } from './classifier'
import { configHashOf, loadConfig } from './config'
import { llamaLabeller } from './llm'

export interface DescribeDeps {
  classifier?: (threads: number) => Classifier
  labeller?: (threads: number) => Labeller
  env?: Record<string, string | undefined>
}

export function describerPins(config: DescriberConfig): string[] {
  return [modelPin(modelByKey(CLASSIFIER_MODEL_KEY)), ...(config.llm ? [modelPin(modelByKey(LLM_MODEL_KEY)), modelPin(modelByKey(RUNTIME_MODEL_KEY))] : [])]
}

export function currentDescriber(env: Record<string, string | undefined> = process.env): { ok: true; config: DescriberConfig; path: string; configHash: string; created: boolean } | { ok: false; problem: string; path: string } {
  const loaded = loadConfig(env)
  if (!loaded.ok) return loaded
  return { ...loaded, configHash: configHashOf(loaded.config, describerPins(loaded.config)) }
}

export async function describePeople(handle: Database, options: DescribeOptions = {}, deps: DescribeDeps = {}): Promise<DescribeReport & { created: boolean }> {
  const current = currentDescriber(deps.env)
  if (!current.ok) throw new Error(`describerConfigInvalid: ${current.path}: ${current.problem}`)
  const config = { ...current.config, threads: options.threads ?? current.config.threads, llm: options.llm ?? current.config.llm }
  if (current.created) options.log?.(`describe: wrote the starting labels to ${current.path}; edit them for the people you want to find`)
  const makeClassifier = deps.classifier ?? ((threads: number) => gliner2Classifier(threads))
  const makeLabeller = deps.labeller ?? ((threads: number) => llamaLabeller(threads))
  const report = await runDescribe({
    handle,
    config,
    configPath: current.path,
    configHash: config.llm === current.config.llm ? current.configHash : configHashOf(config, describerPins(config)),
    classifier: () => makeClassifier(config.threads),
    labeller: config.llm ? () => makeLabeller(config.threads) : null,
    options,
  })
  return { ...report, created: current.created }
}
