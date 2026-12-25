import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { CONTENT_SCHEMA } from '../../media/content/types'
import { readParts } from '../../media/content/read'
import type { ContentPart } from '../../media/content/types'
import { LIST_KEYS, MESSAGES_FILE, MESSAGES_KEYS, ORDER_FROM, ORDER_KEYS, READS, STEP_KEYS, VIAS } from './types'
import type { CallOrder, MessageType, PlatformMessages, ReaderAnswers, Reads, TypeList } from './types'

const sourceRoot = join(import.meta.dir, '..', '..')

type Loose = Record<string, unknown>

const isTable = (value: unknown): value is Loose => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const extra = (value: Loose, allowed: readonly string[], where: string): string[] => Object.keys(value).filter((key) => !allowed.includes(key)).map((key) => `${where} has the unknown key ${key}`)

export const messagesPath = (platform: string, root: string = sourceRoot): string => join(root, platform, MESSAGES_FILE)

function partProblems(part: unknown, where: string): string[] {
  if (!isTable(part) || !isText(part.kind)) return [`${where} has no kind`]
  if (!Object.hasOwn(CONTENT_SCHEMA, part.kind)) return [`${where} is ${part.kind}, which is not a kind log can draw: ${Object.keys(CONTENT_SCHEMA).join(', ')}`]
  const problems = extra(part, ['kind', ...CONTENT_SCHEMA[part.kind as keyof typeof CONTENT_SCHEMA]], `${where} (${part.kind})`)
  if (part.kind === 'unknown' && !isText(part.text)) problems.push(`${where} is unknown and says nothing: read it, or give it words`)
  return problems
}

function typeProblems(name: string, type: unknown): string[] {
  const where = `types.${name}`
  if (!isTable(type)) return [`${where} is not a map`]
  const problems = extra(type, ['example', 'shown'], where)
  if (!isTable(type.example)) problems.push(`${where}.example is missing: give one made-up message`)
  if (!Array.isArray(type.shown)) return [...problems, `${where}.shown is not a list`]
  const found = type.shown.flatMap((part, index) => partProblems(part, `${where}.shown[${index}]`))
  if (!found.length && !isDeepStrictEqual(readParts(type.shown), type.shown)) found.push(`${where}.shown has a value of the wrong type, so log would drop it`)
  return [...problems, ...found]
}

function reasonProblems(value: unknown, where: string): string[] {
  if (value === undefined) return []
  if (!isTable(value)) return [`${where} is not a map`]
  return Object.entries(value).filter(([, why]) => !isText(why)).map(([name]) => `${where}.${name} has no reason`)
}

function listProblems(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) return ['lists is not a list']
  return value.flatMap((one, index) => (isTable(one) && isText(one.file) && isText(one.match) ? extra(one, LIST_KEYS, `lists[${index}]`) : [`lists[${index}] needs a file and a match`]))
}

function orderProblems(value: unknown): string[] {
  if (value === undefined) return []
  if (!isTable(value)) return ['order is not a map']
  const problems = extra(value, ORDER_KEYS, 'order')
  if (!(ORDER_FROM as readonly unknown[]).includes(value.from)) problems.push(`order.from is ${String(value.from)}, not one of ${ORDER_FROM.join(', ')}`)
  if (!isText(value.source)) problems.push('order.source is missing: say what the order was read from')
  if (!Array.isArray(value.steps) || !value.steps.length) return [...problems, 'order.steps is empty: list the calls in the order the site makes them']
  const vias = value.steps.map((step) => (isTable(step) ? step.via : undefined))
  value.steps.forEach((step, index) => {
    const where = `order.steps[${index}]`
    if (!isTable(step) || !isText(step.call) || !isText(step.does)) return problems.push(`${where} needs a via, a call and what it does`)
    problems.push(...extra(step, STEP_KEYS, where))
    if (!(VIAS as readonly unknown[]).includes(step.via)) problems.push(`${where}.via is ${String(step.via)}, not one of ${VIAS.join(', ')}`)
  })
  const connects = vias.filter((via) => via === 'connect').length
  if (connects !== 1) problems.push(`order has ${connects} connect steps: the live connection is opened once and stays open`)
  if (vias.includes('live') && vias.indexOf('live') < vias.indexOf('connect')) problems.push('order has a live step before the connection is opened')
  return problems
}

export function shapeProblems(raw: unknown, platform: string): string[] {
  if (!isTable(raw)) return ['the file is not a YAML map']
  const problems = [...extra(raw, MESSAGES_KEYS, 'the file'), ...listProblems(raw.lists), ...reasonProblems(raw.notRead, 'notRead'), ...reasonProblems(raw.notMessages, 'notMessages'), ...orderProblems(raw.order)]
  if (raw.platform !== platform) problems.push(`platform is ${String(raw.platform)}, but the folder is ${platform}`)
  if (!(READS as readonly unknown[]).includes(raw.reads)) return [...problems, `reads is ${String(raw.reads)}, not one of ${READS.join(', ')}`]
  if (raw.reads !== 'all') {
    if (!isText(raw.why)) problems.push(`reads is ${String(raw.reads)} without a why`)
    if (raw.types === undefined) return problems
    if (raw.order === undefined) problems.push('types are listed before log reads its messages, so order must say which calls come first')
  }
  if (!isText(raw.source)) problems.push('source is missing: say where the list of types comes from')
  if (!isTable(raw.types) || !Object.keys(raw.types).length) return [...problems, 'types is empty: list every type of message this platform has']
  return [...problems, ...Object.entries(raw.types).flatMap(([name, type]) => typeProblems(name, type))]
}

export function parseMessages(text: string, platform: string): PlatformMessages {
  const raw = Bun.YAML.parse(text) as Loose
  const problems = shapeProblems(raw, platform)
  if (problems.length) throw new Error(`src/${platform}/${MESSAGES_FILE}: ${problems.join('; ')}`)
  return { platform, reads: raw.reads as Reads, ...(raw.why ? { why: String(raw.why) } : {}), ...(raw.source ? { source: String(raw.source) } : {}), lists: (raw.lists ?? []) as TypeList[], types: (raw.types ?? {}) as Record<string, MessageType>, notRead: (raw.notRead ?? {}) as Record<string, string>, notMessages: (raw.notMessages ?? {}) as Record<string, string>, ...(raw.order ? { order: raw.order as CallOrder } : {}) }
}

export function loadPlatformMessages(platform: string, root: string = sourceRoot): PlatformMessages {
  const path = messagesPath(platform, root)
  if (!existsSync(path)) throw new Error(`src/${platform}/${MESSAGES_FILE} is missing: every platform lists its message types`)
  return parseMessages(readFileSync(path, 'utf8'), platform)
}

export function namesIn(list: TypeList, text: string): string[] {
  const from = list.after ? text.indexOf(list.after) : 0
  if (from < 0) return []
  const end = list.after ? text.indexOf('}', from) : text.length
  return [...new Set([...text.slice(from, end < 0 ? undefined : end).matchAll(new RegExp(list.match, 'gm'))].map((found) => `${list.prefix ?? ''}${found[1]}`))]
}

export function missingTypes(messages: PlatformMessages, root: string): string[] {
  const listed = new Set([messages.types, messages.notRead, messages.notMessages].flatMap((table) => Object.keys(table).flatMap((name) => [name, name.split('.')[0]!])))
  return messages.lists.flatMap((list) => {
    const path = join(root, list.file)
    const names = existsSync(path) ? namesIn(list, readFileSync(path, 'utf8')) : []
    if (!names.length) return [`its list of types in ${list.file}${list.after ? ` (${list.after})` : ''} can't be read`]
    return names.filter((name) => !listed.has(name)).map((name) => `${name} is in ${list.file} but not listed: add it to types, or to notMessages with a reason`)
  })
}

function readerIsUsed(platform: string, root: string): boolean {
  const engine = join(root, 'python', `${platform}Api`)
  return existsSync(engine) && readdirSync(engine).some((name) => name.endsWith('.py') && !name.startsWith('test') && /\bcontent\.\w+\(/.test(readFileSync(join(engine, name), 'utf8')))
}

export function readerProblems(messages: PlatformMessages, answers: ReaderAnswers): string[] {
  if (!answers.readers.includes(messages.platform)) return ['it has no reader: write one in python/platformKit/content and add it to READERS']
  return Object.entries(messages.types).flatMap(([name, type]) => {
    const answer = answers.read[messages.platform]?.[name]
    if (!answer || 'error' in answer) return [`${name}: the reader failed on its example (${answer?.error ?? 'no answer'})`]
    return isDeepStrictEqual(answer.parts, type.shown) ? [] : [`${name}: the file says ${JSON.stringify(type.shown)}, but the reader gives ${JSON.stringify(answer.parts)}`]
  })
}

export function messagesProblems(messages: PlatformMessages, answers: ReaderAnswers, built: boolean, root: string): string[] {
  const early = messages.reads === 'none' && built ? ['log reads its messages now, so list every type with an example (reads: all)'] : []
  if (!Object.keys(messages.types).length) return answers.readers.includes(messages.platform) ? [...early, 'it has a reader, so list the types it reads'] : early
  const unused = messages.reads === 'all' && !readerIsUsed(messages.platform, root) ? [`python/${messages.platform}Api never calls its reader, so nothing it reads reaches a card`] : []
  return [...early, ...missingTypes(messages, root), ...readerProblems(messages, answers), ...unused]
}

const kindsOf = (parts: readonly ContentPart[]): string => [...new Set(parts.map((part) => part.kind))].join(' + ') || 'its own words'

const ORDER_WORDS: Record<CallOrder['from'], string> = { recording: "log's own recording of the site", siteCode: "the site's own code", openSource: 'an open source client that works with it' }
const VIA_WORDS: Record<CallOrder['steps'][number]['via'], string> = { page: 'page', request: 'request', connect: 'opens the live connection', live: 'on the open connection' }

export function orderLines(order: CallOrder | undefined): string[] {
  if (!order) return []
  return [`The order its messages are read in, from ${ORDER_WORDS[order.from]}:`, ...order.steps.map((step, index) => `  ${index + 1}. ${step.call} (${VIA_WORDS[step.via]}): ${step.does}`)]
}

export function messageLines(messages: PlatformMessages): string[] {
  const state = messages.reads === 'all' ? [] : [`Message types: ${messages.reads === 'words' ? 'only the words are read' : 'none read'}. ${messages.why}.`]
  if (!Object.keys(messages.types).length) return [...state, ...orderLines(messages.order)]
  const row = ([name, type]: [string, MessageType]): string => `  ${name}: ${kindsOf(type.shown)}`
  const gaps = Object.entries(messages.notRead).map(([name, why]) => `  ${name}: not read yet, ${why}`)
  const heading = messages.reads === 'all' ? 'Message types' : 'Types its reader is ready for'
  return [...state, `${heading} (${Object.keys(messages.types).length}), each with the kind a card draws it as:`, ...Object.entries(messages.types).map(row), ...gaps, ...orderLines(messages.order)]
}
