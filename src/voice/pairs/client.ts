import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { BM25, tokenize } from 'bm25s'
import { VectorDB } from 'verso-db'
import type { Collection } from 'verso-db'
import { reciprocalRankFusion, searchRoot } from '../../search/conversations/index'
import type { Conversation, Embedder } from '../../search/conversations/index'
import { profileOf, shortIndexProblem, startRatesOf, tornVectors, voiceVectorsProblem, wordCounts } from './helpers/index'
import { buildPhraseIndex, writePhraseIndex } from '../phrases/index'
import { sameChatId } from '../../twitter/dm/person/client'
import { NEAR_PAIRS, SAID_MESSAGES, TIER_ORDER, VOICE_DEPTH, VOICE_INDEX_RETIRE_MS, VOICE_SWAP_TRIES, VOICE_SWAP_WAIT_MS } from './types'
import type { NearPair, VoicePair, VoiceProfile, VoiceTarget } from './types'

type PairMeta = { platform: string; conversationId: string }

export interface VoiceIndex {
  dir: string
  pairs: VoicePair[]
  byId: Map<string, VoicePair>
  profiles: Record<string, VoiceProfile>
  keyword: BM25
  embedder: Embedder
  vectors?: Collection<PairMeta>
  wording?: Collection<PairMeta>
  problem?: string
  close(): Promise<void>
}

export function voiceDir(): string {
  return join(searchRoot(), 'voice')
}

export function writeJsonAtomic(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  const pending = `${path}.${process.pid}.pending`
  writeFileSync(pending, JSON.stringify(value))
  renameSync(pending, path)
}

export function readJsonTolerant<T>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return fallback
  }
}

function chatOf(c: Conversation): { chat: string; kind: 'dm' | 'group' } {
  const named = /^group (.+)$/.exec(c.box)?.[1]
  const kind = c.with.length > 1 || c.box.startsWith('group') ? 'group' : 'dm'
  return { chat: named ?? c.with.join(', '), kind }
}

export function pairsOf(conversations: readonly Conversation[]): VoicePair[] {
  const out: VoicePair[] = []
  for (const c of conversations) {
    const { chat, kind } = chatOf(c)
    const said = c.messages.filter((m) => m.text.trim())
    if (!said.some((m) => m.fromMe)) continue
    const answered = new Set<string>()
    for (let i = 0; i < said.length; i++) {
      if (!said[i].fromMe) continue
      let end = i
      while (end + 1 < said.length && said[end + 1].fromMe) end++
      const before: typeof said = []
      for (let j = i - 1; j >= 0 && !said[j].fromMe && before.length < SAID_MESSAGES; j--) before.unshift(said[j])
      for (const m of before) answered.add(m.id)
      out.push({
        id: `${c.platform}:${c.account}:${c.conversationId}:${said[i].id}`,
        platform: c.platform,
        account: c.account,
        conversationId: c.conversationId,
        chat,
        kind,
        with: c.with,
        at: said[end].at,
        said: before.map((m) => m.text.replace(/\s+/g, ' ').trim()).join('\n'),
        saidBy: before.length ? before[before.length - 1].from : null,
        reply: said.slice(i, end + 1).map((m) => m.text.replace(/\s+/g, ' ').trim()).join('\n'),
        parts: end - i + 1,
        gaps: said.slice(i + 1, end + 1).map((m, k) => Math.max(0, (Date.parse(m.at ?? '') - Date.parse(said[i + k].at ?? '')) / 1000)).filter((g) => Number.isFinite(g)),
      })
      i = end
    }
    for (const m of said) {
      if (m.fromMe || answered.has(m.id)) continue
      out.push({
        id: `${c.platform}:${c.account}:${c.conversationId}:${m.id}`,
        platform: c.platform,
        account: c.account,
        conversationId: c.conversationId,
        chat,
        kind,
        with: c.with,
        at: m.at,
        said: m.text.replace(/\s+/g, ' ').trim(),
        saidBy: m.from,
        reply: '',
        parts: 0,
        gaps: [],
      })
    }
  }
  return out
}

export function profilesOf(pairs: readonly VoicePair[]): Record<string, VoiceProfile> {
  const everyone = wordCounts(pairs)
  const groups = new Map<string, VoicePair[]>()
  const add = (key: string, pair: VoicePair) => groups.set(key, [...(groups.get(key) ?? []), pair])
  for (const pair of pairs) {
    add(`chat:${pair.platform}:${pair.conversationId}`, pair)
    if (pair.kind === 'dm') for (const person of pair.with) add(`person:${person.toLowerCase()}`, pair)
    add(`platform:${pair.platform}`, pair)
    add('everyone', pair)
  }
  const profiles = Object.fromEntries([...groups.entries()].map(([key, list]) => [key, profileOf(key, list, everyone, pairs.length)]))
  if (profiles.everyone) profiles.everyone.startRates = startRatesOf(pairs)
  return profiles
}

function situationOf(pair: VoicePair): string {
  return pair.said || pair.reply
}

export function newestAt(pairs: readonly VoicePair[]): string {
  const newest = pairs.reduce((latest, p) => Math.max(latest, Date.parse(p.at ?? '') || 0), 0)
  return new Date(newest || Date.now()).toISOString()
}

const INDEX_FILES = ['pairs.json', 'profiles.json', 'phrases.json', 'model.json', 'bm25', 'vectors']

async function moveFolder(from: string, to: string): Promise<void> {
  for (let tries = 1; ; tries++) {
    try {
      return renameSync(from, to)
    } catch (error) {
      if (tries >= VOICE_SWAP_TRIES) throw error
      await new Promise((done) => setTimeout(done, VOICE_SWAP_WAIT_MS))
    }
  }
}

function running(pid: number): boolean {
  try {
    return process.kill(pid, 0)
  } catch (error) {
    return (error as { code?: string }).code === 'EPERM'
  }
}

function clearAbandoned(dir: string): void {
  const started = `${basename(dir)}.building-`
  if (!existsSync(dirname(dir))) return
  for (const name of readdirSync(dirname(dir))) {
    const pid = name.startsWith(started) ? Number(name.slice(started.length)) : 0
    if (pid && pid !== process.pid && !running(pid)) rmSync(join(dirname(dir), name), { recursive: true, force: true })
  }
}

async function swapIn(fresh: string, dir: string): Promise<void> {
  if (!existsSync(dir)) return moveFolder(fresh, dir)
  const replaced = `${dir}.replaced-${process.pid}`
  await moveFolder(dir, replaced)
  try {
    await moveFolder(fresh, dir)
  } catch (error) {
    await moveFolder(replaced, dir)
    throw error
  }
  for (const name of readdirSync(replaced)) if (!INDEX_FILES.includes(name)) await moveFolder(join(replaced, name), join(dir, name))
  rmSync(replaced, { recursive: true, force: true })
}

async function vectorsOf(texts: readonly string[], embedder: Embedder, batch: number): Promise<Map<string, Float32Array>> {
  const wanted = [...new Set(texts)].sort((a, b) => a.length - b.length)
  const vectors = new Map<string, Float32Array>()
  for (let start = 0; start < wanted.length; start += batch) {
    const slice = wanted.slice(start, start + batch)
    const embedded = await embedder.embed(slice)
    slice.forEach((text, i) => vectors.set(text, embedded[i]))
  }
  return vectors
}

export async function buildVoiceIndex(conversations: readonly Conversation[], embedder: Embedder, dir = voiceDir(), batch = 64): Promise<{ pairs: number; profiles: number; ms: number; current?: boolean }> {
  const started = performance.now()
  await closeSharedVoiceIndex()
  const pairs = pairsOf(conversations)
  const answered = pairs.filter((p) => p.reply.trim())
  const newest = newestAt(pairs)
  const built = readJsonTolerant<{ builtAt?: string }>(join(dir, 'model.json'), {})
  const held = readJsonTolerant<VoicePair[] | null>(join(dir, 'pairs.json'), null)
  if (built.builtAt && held && held.length === pairs.length && Date.parse(newest) <= Date.parse(built.builtAt)) {
    const index = await openVoiceIndex(embedder, dir)
    await index.close()
    if (!index.problem) return { pairs: pairs.length, profiles: Object.keys(readProfiles(dir)).length, ms: performance.now() - started, current: true }
  }
  const profiles = profilesOf(pairs)
  const fresh = `${dir}.building-${process.pid}`
  clearAbandoned(dir)
  rmSync(fresh, { recursive: true, force: true })
  try {
    mkdirSync(fresh, { recursive: true })
    writeJsonAtomic(join(fresh, 'pairs.json'), pairs)
    writeJsonAtomic(join(fresh, 'profiles.json'), profiles)
    writePhraseIndex(buildPhraseIndex(answered.map((p) => p.reply)), fresh)
    writeJsonAtomic(join(fresh, 'model.json'), { model: embedder.model, dimensions: embedder.dimensions, builtAt: newest })
    const keyword = new BM25()
    keyword.index(tokenize(pairs.map(situationOf)))
    await keyword.save(join(fresh, 'bm25'))
    const vectors = await vectorsOf([...pairs.map(situationOf), ...answered.map((p) => p.reply)], embedder, batch)
    const db = await VectorDB.open({ path: join(fresh, 'vectors') })
    try {
      const shape = { vector: { dimensions: embedder.dimensions, metric: 'cosine' as const }, index: { type: 'hnsw' as const, profile: 'balanced' as const } }
      const fill = async (name: string, list: readonly VoicePair[], textOf: (pair: VoicePair) => string) => {
        const collection = await db.createCollection<PairMeta>(name, shape)
        for (let start = 0; start < list.length; start += batch) await collection.insert(list.slice(start, start + batch).map((p) => ({ id: p.id, vector: vectors.get(textOf(p))!, metadata: { platform: p.platform, conversationId: p.conversationId } })))
      }
      await fill('pairs', pairs, situationOf)
      await fill('wording', answered, (p) => p.reply)
    } finally {
      await db.close()
    }
    const written = await openVoiceIndex(embedder, fresh)
    await written.close()
    if (written.problem) throw new Error(`voiceIndexBuildFailed: the new voice index doesn't read back (${written.problem}); the one in use was left as it is`)
    await swapIn(fresh, dir)
  } catch (error) {
    rmSync(fresh, { recursive: true, force: true })
    throw error
  }
  return { pairs: pairs.length, profiles: Object.keys(profiles).length, ms: performance.now() - started }
}

let shared: { key: string; index: Promise<VoiceIndex> } | null = null

export function voiceIndexStamp(dir = voiceDir()): string {
  const stampOf = (name: string) => {
    try {
      return statSync(join(dir, name)).mtimeMs
    } catch {
      return 0
    }
  }
  return ['pairs.json', 'profiles.json', 'bm25', 'vectors'].map(stampOf).join(':')
}

function retireLater(index: Promise<VoiceIndex>): void {
  const timer = setTimeout(() => void index.then((held) => held.close()).catch(() => {}), VOICE_INDEX_RETIRE_MS)
  timer.unref?.()
}

export async function closeSharedVoiceIndex(): Promise<void> {
  const held = shared
  shared = null
  if (held) await held.index.then((index) => index.close()).catch(() => {})
}

export async function openSharedVoiceIndex(embedder: Embedder, dir = voiceDir()): Promise<VoiceIndex> {
  const key = `${dir}|${embedder.model}|${voiceIndexStamp(dir)}`
  if (shared?.key !== key) {
    const older = shared
    const opening = openVoiceIndex(embedder, dir)
    shared = { key, index: opening }
    opening.catch(() => {
      if (shared?.index === opening) shared = null
    })
    if (older) retireLater(older.index)
  }
  const index = await shared.index
  return { ...index, close: async () => {} }
}

export async function openVoiceIndex(embedder: Embedder, dir = voiceDir()): Promise<VoiceIndex> {
  const pairs = readJsonTolerant<VoicePair[] | null>(join(dir, 'pairs.json'), null)
  if (!pairs) throw new Error(`voiceIndexNeedsRebuild: no readable voice index at ${dir}; build it with \`log voice index\``)
  const profiles = readJsonTolerant<Record<string, VoiceProfile>>(join(dir, 'profiles.json'), {})
  const keyword = await BM25.load(join(dir, 'bm25')).catch(() => {
    const rebuilt = new BM25()
    rebuilt.index(tokenize(pairs.map(situationOf)))
    return rebuilt
  })
  let vectors: Collection<PairMeta> | undefined
  let wording: Collection<PairMeta> | undefined
  let problem = voiceVectorsProblem(dir)
  let close = async (): Promise<void> => {}
  const note = (error: unknown) => {
    if (tornVectors(error)) problem ??= error instanceof Error ? error.message : String(error)
    return undefined
  }
  try {
    const db = await VectorDB.open({ path: join(dir, 'vectors') })
    close = () => db.close()
    vectors = await db.collection<PairMeta>('pairs').catch(note)
    wording = await db.collection<PairMeta>('wording').catch(note)
    if (vectors && wording) problem ??= shortIndexProblem({ pairs: vectors.count(), wording: wording.count() }, { pairs: pairs.length, wording: pairs.filter((p) => p.reply.trim()).length })
  } catch (error) {
    note(error)
    vectors = undefined
    wording = undefined
  }
  return { dir, pairs, byId: new Map(pairs.map((p) => [p.id, p])), profiles, keyword, embedder, vectors, wording, ...(problem ? { problem } : {}), close }
}

export function isOneToOneWith(pair: VoicePair, target: VoiceTarget): boolean {
  if (target.with?.length !== 1 || pair.kind !== 'dm' || pair.with.length !== 1) return false
  if (target.platform && pair.platform !== target.platform) return false
  return pair.with[0].toLowerCase() === target.with[0].toLowerCase()
}

export function tierOf(pair: VoicePair, target: VoiceTarget): NearPair['tier'] {
  if (target.conversationId && sameChatId(pair.platform, pair.conversationId, target.conversationId) && (!target.platform || pair.platform === target.platform)) return 'sameChat'
  if (!target.conversationId && isOneToOneWith(pair, target)) return 'sameChat'
  const people = new Set((target.with ?? []).map((w) => w.toLowerCase()))
  if (people.size && pair.with.some((w) => people.has(w.toLowerCase()))) return 'samePerson'
  if (target.platform && pair.platform === target.platform) return 'samePlatform'
  return 'anywhere'
}

export async function nearestPairs(index: VoiceIndex, situation: string, target: VoiceTarget, limit = NEAR_PAIRS): Promise<NearPair[]> {
  const depth = Math.min(index.pairs.length, VOICE_DEPTH)
  if (!depth) return []
  const byKeyword = (() => {
    const tokens = tokenize([situation])
    const words = new Map([...tokens.vocab].map(([word, id]) => [id, word]))
    const terms = [tokens.ids[0].map((id) => words.get(id) ?? '').filter(Boolean)]
    if (!terms[0].length) return []
    const found = index.keyword.retrieve(terms, { k: depth })
    return Array.from(found.documents[0]).filter((_, i) => found.scores[0][i] > 0).map((n) => index.pairs[n as number].id)
  })()
  const [vector] = await index.embedder.embed([situation])
  const found = index.vectors ? await index.vectors.search({ vector, limit: depth }) : null
  const byMeaning = found ? found.matches.map((m: { id: string | number }) => String(m.id)) : []
  const fused = reciprocalRankFusion([byKeyword, byMeaning]).filter((f) => index.byId.get(f.id)?.reply.trim())
  const ranked = fused.map((f, i) => ({ pair: index.byId.get(f.id)!, rank: i + 1 })).map((r) => ({ ...r, tier: tierOf(r.pair, target) }))
  const inChat = index.pairs.filter((p) => p.reply.trim() && tierOf(p, target) === 'sameChat')
  const seen = new Set(ranked.map((r) => r.pair.id))
  const recent = inChat.filter((p) => !seen.has(p.id)).sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? ''))).map((pair, i) => ({ pair, rank: ranked.length + i + 1, tier: 'sameChat' as const }))
  return [...ranked, ...recent].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.rank - b.rank).slice(0, limit)
}

export async function closestWording(index: VoiceIndex, draft: string, target: VoiceTarget, limit = NEAR_PAIRS): Promise<NearPair[]> {
  const depth = Math.min(index.pairs.length, VOICE_DEPTH)
  if (!depth || !draft.trim() || !index.wording) return []
  const [vector] = await index.embedder.embed([draft])
  const found = (await index.wording.search({ vector, limit: depth })).matches.map((m: { id: string | number }) => String(m.id)).filter((id) => index.byId.get(id)?.reply.trim())
  return found
    .map((id, i) => ({ pair: index.byId.get(id)!, rank: i + 1 }))
    .map((r) => ({ ...r, tier: tierOf(r.pair, target) }))
    .sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || a.rank - b.rank)
    .slice(0, limit)
}

export function recentInChat(index: Pick<VoiceIndex, 'pairs'>, target: VoiceTarget, limit = NEAR_PAIRS): VoicePair[] {
  return index.pairs
    .filter((p) => p.reply.trim() && tierOf(p, target) === 'sameChat')
    .sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')))
    .slice(0, limit)
}

export function readProfiles(dir = voiceDir()): Record<string, VoiceProfile> {
  return readJsonTolerant<Record<string, VoiceProfile>>(join(dir, 'profiles.json'), {})
}

export function profileFor(index: Pick<VoiceIndex, 'profiles'>, target: VoiceTarget): VoiceProfile | null {
  const p = index.profiles
  if (target.conversationId && target.platform && p[`chat:${target.platform}:${target.conversationId}`]?.replies) return p[`chat:${target.platform}:${target.conversationId}`]
  for (const person of target.with ?? []) if (p[`person:${person.toLowerCase()}`]?.replies) return p[`person:${person.toLowerCase()}`]
  if (target.platform && p[`platform:${target.platform}`]) return p[`platform:${target.platform}`]
  return p.everyone ?? null
}
