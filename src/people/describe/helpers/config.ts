import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { logHome } from '../../../config/logHome/index'
import { DEFAULT_DESCRIBER_CONFIG, DESCRIBE_CONFIG_FILE, UNKNOWN_ROLE } from '../types'
import type { DescriberConfig } from '../types'

type Env = Record<string, string | undefined>

const NAME = /^[a-z][A-Za-z0-9]*$/

export function configPath(env: Env = process.env): string {
  return env.LOG_DESCRIBER_CONFIG?.trim() || join(logHome(env), DESCRIBE_CONFIG_FILE)
}

const mapLines = (entries: Record<string, string>): string[] => Object.entries(entries).map(([name, text]) => `  ${name}: ${JSON.stringify(text)}`)

export function configYaml(config: DescriberConfig): string {
  return [
    '# Who log looks for in bios. Write your own labels: a camelCase name and what it means in plain words.',
    '# A bio no label fits is saved as unknown. Changing anything here marks every earlier answer stale.',
    'labels:',
    ...mapLines(config.labels),
    '# Words to copy out of the bio word for word, each with what it means.',
    'extract:',
    ...mapLines(config.extract),
    '# The classifier answer is kept at or above this score; below it the small LLM decides.',
    `sureAbove: ${config.sureAbove}`,
    `threads: ${config.threads}`,
    `llm: ${config.llm}`,
    '# Named sets of labels, for log people labelled --group <name>.',
    'groups:',
    ...Object.entries(config.groups).map(([name, labels]) => `  ${name}: [${labels.join(', ')}]`),
    '',
  ].join('\n')
}

function namedMap(value: unknown, what: string, reserved: string[] = []): { ok: true; map: Record<string, string> } | { ok: false; problem: string } {
  if (value === undefined || value === null) return { ok: true, map: {} }
  if (typeof value !== 'object' || Array.isArray(value)) return { ok: false, problem: `${what} must be a map of name: "what it means"` }
  const map: Record<string, string> = {}
  for (const [name, text] of Object.entries(value as Record<string, unknown>)) {
    if (!NAME.test(name)) return { ok: false, problem: `${what} ${name} must be camelCase` }
    if (reserved.includes(name)) return { ok: false, problem: `${name} is kept for bios no label fits` }
    if (typeof text !== 'string' || !text.trim()) return { ok: false, problem: `${what} ${name} needs a description` }
    map[name] = text.trim()
  }
  return { ok: true, map }
}

export function parseConfig(raw: unknown): { ok: true; config: DescriberConfig } | { ok: false; problem: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, problem: 'the describer config is not a YAML map' }
  const data = raw as Record<string, unknown>
  const labels = namedMap(data.labels, 'label', [UNKNOWN_ROLE])
  if (!labels.ok) return labels
  if (Object.keys(labels.map).length < 2) return { ok: false, problem: 'the describer needs at least two labels' }
  const extract = namedMap(data.extract, 'extract field', ['role', 'evidence'])
  if (!extract.ok) return extract
  const sureAbove = typeof data.sureAbove === 'number' ? data.sureAbove : DEFAULT_DESCRIBER_CONFIG.sureAbove
  if (sureAbove <= 0 || sureAbove > 1) return { ok: false, problem: 'sureAbove must be between 0 and 1' }
  const threads = typeof data.threads === 'number' && Number.isInteger(data.threads) && data.threads > 0 ? data.threads : DEFAULT_DESCRIBER_CONFIG.threads
  const groupsIn = data.groups ?? {}
  if (typeof groupsIn !== 'object' || Array.isArray(groupsIn)) return { ok: false, problem: 'groups must be a map of name: [label, label]' }
  const groups: Record<string, string[]> = {}
  for (const [name, members] of Object.entries(groupsIn as Record<string, unknown>)) {
    if (!Array.isArray(members)) return { ok: false, problem: `group ${name} must list labels` }
    const list = members.map(String)
    const missing = list.filter((r) => !(r in labels.map))
    if (missing.length) return { ok: false, problem: `group ${name} names labels that are not in labels: ${missing.join(', ')}` }
    groups[name] = list
  }
  return { ok: true, config: { labels: labels.map, extract: extract.map, sureAbove, threads, llm: data.llm !== false, groups } }
}

export function loadConfig(env: Env = process.env): { ok: true; config: DescriberConfig; path: string; created: boolean } | { ok: false; problem: string; path: string } {
  const path = configPath(env)
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, configYaml(DEFAULT_DESCRIBER_CONFIG), 'utf8')
    return { ok: true, config: DEFAULT_DESCRIBER_CONFIG, path, created: true }
  }
  try {
    const parsed = parseConfig(Bun.YAML.parse(readFileSync(path, 'utf8')))
    return parsed.ok ? { ...parsed, path, created: false } : { ...parsed, path }
  } catch (error) {
    return { ok: false, problem: `the describer config did not parse: ${error instanceof Error ? error.message : String(error)}`, path }
  }
}

const sortedMap = (map: Record<string, string>) => Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))

export function configHashOf(config: DescriberConfig, pins: readonly string[]): string {
  return createHash('sha1').update(JSON.stringify({ labels: sortedMap(config.labels), extract: sortedMap(config.extract), sureAbove: config.sureAbove, llm: config.llm, pins: [...pins].sort() })).digest('hex').slice(0, 12)
}

export function inputHashOf(text: string): string {
  return createHash('sha1').update(text).digest('hex').slice(0, 16)
}
