import { noul } from 'jev-spec'
import type { RequirementAnchors } from '../anchors/types'
import { MET, NOT_VIOLATED } from '../types'

const descriptions = 'src/storage/platform/helpers/descriptions.ts'
const platformTypes = 'src/storage/platform/types.ts'
const storage = 'src/storage/platform/client.ts'
const migrations = 'src/storage/schema/helpers/migrations.ts'
const types = 'src/people/describe/types.ts'
const client = 'src/people/describe/client.ts'
const machine = 'src/people/describe/machine.ts'
const config = 'src/people/describe/helpers/config.ts'
const classifier = 'src/people/describe/helpers/classifier.ts'
const llm = 'src/people/describe/helpers/llm.ts'
const run = 'src/people/describe/helpers/run.ts'
const python = 'python/describe/classify.py'
const manifest = 'src/models/manifest/types.ts'
const store = 'src/models/store/client.ts'
const effects = 'src/models/store/helpers/effects.ts'
const cli = 'src/cli/people/index.ts'

const anchors: RequirementAnchors = {
  'REQ-DESCRIBE-01': [
    { kind: 'symbol', file: config, name: 'parseConfig' },
    { kind: 'symbol', file: config, name: 'loadConfig' },
    { kind: 'symbol', file: config, name: 'configHashOf' },
    { kind: 'symbol', file: types, name: 'DEFAULT_DESCRIBER_CONFIG' },
    { kind: 'string', file: types, includes: 'describer.yaml' },
  ],
  'REQ-DESCRIBE-02': [
    { kind: 'symbol', file: classifier, name: 'gliner2Classifier' },
    { kind: 'string', file: python, includes: 'roleEvidence' },
    { kind: 'symbol', file: machine, name: 'classifierDecision' },
    { kind: 'uses', file: machine, name: 'quoteIn' },
  ],
  'REQ-DESCRIBE-03': [
    { kind: 'symbol', file: llm, name: 'grammarOf' },
    { kind: 'symbol', file: llm, name: 'llamaLabeller' },
    { kind: 'symbol', file: llm, name: 'promptOf' },
    { kind: 'symbol', file: llm, name: 'quoteIn' },
    { kind: 'string', file: llm, includes: 'word for word' },
  ],
  'REQ-DESCRIBE-04': [
    { kind: 'symbol', file: descriptions, name: 'personDescribedEvent' },
    { kind: 'symbol', file: descriptions, name: 'derivePersonDescription' },
    { kind: 'string', file: platformTypes, includes: 'personDescribed' },
    { kind: 'uses', file: storage, name: 'derivePersonDescription' },
    { kind: 'string', file: migrations, includes: 'CREATE TABLE IF NOT EXISTS personDescriptions' },
    { kind: 'symbol', file: client, name: 'recordDescription' },
  ],
  'REQ-DESCRIBE-05': [
    { kind: 'symbol', file: machine, name: 'describeMachine' },
    { kind: 'symbol', file: run, name: 'describePeople' },
    { kind: 'uses', file: cli, name: 'describePeople' },
    { kind: 'symbol', file: client, name: 'labelledPeople' },
    { kind: 'uses', file: cli, name: 'labelledPeople' },
  ],
  'REQ-DESCRIBE-06': [
    { kind: 'string', file: manifest, includes: 'ggml-org/Qwen3.5-0.8B-GGUF' },
    { kind: 'string', file: manifest, includes: 'ggml-org/llama.cpp' },
    { kind: 'symbol', file: effects, name: 'findRunner' },
    { kind: 'uses', file: store, name: 'filesFor' },
  ],
}

export const personDescribe = {
  description: 'The profile describer: labels from describer.yaml, a local classifier first, one small local LLM only when unsure, every answer quoting the bio, stored as events in log.db',
  specPath: 'docs/specs/personDescribe.md',
  codePaths: [descriptions, platformTypes, storage, migrations, types, client, machine, config, classifier, llm, run, python, manifest, store, effects, cli],
  anchors,
  rubrics: {
    'REQ-DESCRIBE-01': noul('Are the labels, the fields to copy, sureAbove, threads, llm and the named groups read from describer.yaml in the log home (written with the starting labels when missing), with no label set fixed in code, and does configHashOf change when a label, field, sureAbove or a model pin changes so older answers read as stale?'),
    'REQ-DESCRIBE-02': noul('Does the GLiNER2 classifier score each bio against the config labels on the configured thread count, and is its answer kept only when the top score is at or above sureAbove and a quote it found is in the bio word for word?'),
    'REQ-DESCRIBE-03': noul('Is the LLM asked only for bios the classifier was unsure of, at temperature 0 with a fixed seed, with a llama.cpp grammar that allows only the config labels or unknown and the config fields, and is an answer whose evidence is not in the bio word for word saved as unknown, with extracted fields not in the bio dropped?'),
    'REQ-DESCRIBE-04': noul('Is each answer a personDescribed event carrying role, extracted, evidence, source, score, describedBy with the model hash, configHash, inputHash and describedAt, with an id that makes a repeat append nothing, and is personDescriptions a derived table from migration 34 rebuilt from those events?'),
    'REQ-DESCRIBE-05': noul('Does log people describe run the describe machine (reading, classifying, asking) streaming one line per stage and batch, skip bios already described with the same input and config, and does log people labelled filter by label or group, follows the owner and never messaged?'),
    'REQ-DESCRIBE-06': noul('Are the describe GGUF (Hugging Face, by revision and sha256) and the llama.cpp release (GitHub, by tag, per platform, sha256) pinned in LOCAL_MODELS as optional, fetched only by log models --fetch, unpacked and found by name, and never fetched by update?'),
    unspecifiedBehavior: noul('Does any describer code send a message, call a hosted or paid model, or write a bio, name or label to a tracked file?'),
  },
  assertions: {
    'REQ-DESCRIBE-01': MET,
    'REQ-DESCRIBE-02': MET,
    'REQ-DESCRIBE-03': MET,
    'REQ-DESCRIBE-04': MET,
    'REQ-DESCRIBE-05': MET,
    'REQ-DESCRIBE-06': MET,
    unspecifiedBehavior: NOT_VIOLATED,
  },
}
