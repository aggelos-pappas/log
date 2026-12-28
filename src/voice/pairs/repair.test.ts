import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { updateVoiceFor } from '../../indexPass/helpers/voice'
import { hashEmbedder } from '../../search/conversations/index'
import type { Conversation } from '../../search/conversations/index'
import { buildVoiceIndex, closestWording, newestAt, openVoiceIndex, repairVoiceIndex, shortIndexProblem, VOICE_REPAIR_GRACE_MS, voiceIndexNotice, voiceIndexProblem, voiceRepairDeps } from './index'

const talk = (id: string, person: string, lines: [boolean, string][]): Conversation => ({
  platform: 'discord', account: 'discordAccount', conversationId: id, box: 'dm', with: [person],
  messages: lines.map(([fromMe, text], i) => ({ id: `${id}${i}`, at: `2026-10-28T08:0${i}:00Z`, from: fromMe ? 'the owner' : person, fromMe, text })),
})

const TALKS = [
  talk('100', 'grace_ships', [[false, 'are you around for a call this week'], [true, 'yeah thursday works lad']]),
  talk('200', 'linus_k', [[false, 'did you ship the search tool'], [true, 'shipped it last night mate']]),
]

const root = mkdtempSync(join(tmpdir(), 'voiceRepair'))
const before = { db: process.env.LOG_DB, repair: process.env.LOG_VOICE_REPAIR, deps: { ...voiceRepairDeps } }
let count = 0
let dir = ''

beforeEach(async () => {
  dir = join(root, `case${count++}`, 'voice')
  process.env.LOG_DB = join(root, `case${count}.db`)
  delete process.env.LOG_VOICE_REPAIR
  await buildVoiceIndex(TALKS, hashEmbedder(), dir)
})

afterEach(() => {
  Object.assign(voiceRepairDeps, before.deps)
  for (const [key, value] of [['LOG_DB', before.db], ['LOG_VOICE_REPAIR', before.repair]] as const) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

afterAll(() => {
  try {
    rmSync(root, { recursive: true, force: true })
  } catch {
    return
  }
})

const tear = () => writeFileSync(join(dir, 'vectors', 'manifest.json'), Buffer.alloc(261))

async function wordingWorks(): Promise<boolean> {
  const index = await openVoiceIndex(hashEmbedder(), dir)
  const found = await closestWording(index, 'shipped it last night mate', {})
  await index.close()
  return !index.problem && found[0]?.pair.with[0] === 'linus_k'
}

describe('a broken voice index is seen and built again', () => {
  test('a whole index has no problem, and one never built has none either', async () => {
    expect(voiceIndexProblem(dir)).toBeNull()
    expect(voiceIndexNotice(dir)).toBeNull()
    expect(voiceIndexProblem(join(root, 'never'))).toBeNull()
    expect(await wordingWorks()).toBe(true)
  })

  test('a zeroed manifest, a lost pointer and unreadable pairs are each named', async () => {
    tear()
    expect(voiceIndexProblem(dir)).toBe('vectors/manifest.json is unreadable')
    expect(voiceIndexNotice(dir)).toContain('is broken')
    const index = await openVoiceIndex(hashEmbedder(), dir)
    await index.close()
    expect(index.problem).toBe('vectors/manifest.json is unreadable')
    rmSync(join(dir, 'vectors'), { recursive: true, force: true })
    expect(voiceIndexProblem(dir)).toBe('vectors/manifest.json is missing')
    writeFileSync(join(dir, 'pairs.json'), Buffer.alloc(40))
    expect(voiceIndexProblem(dir)).toBe('pairs.json is unreadable')
  })

  test('an index with a tenth of its vectors is short', () => {
    expect(shortIndexProblem({ pairs: 100, wording: 10 }, { pairs: 100, wording: 100 })).toBe('wording holds 10 of 100 vectors')
    expect(shortIndexProblem({ pairs: 99, wording: 100 }, { pairs: 100, wording: 100 })).toBeNull()
  })

  test('the index command rebuilds a torn one, keeps files it did not write and leaves no working folder', async () => {
    tear()
    writeFileSync(join(dir, 'kept.txt'), 'mine')
    const abandoned = `${dir}.building-999999999`
    mkdirSync(abandoned, { recursive: true })
    const built = await updateVoiceFor(TALKS, hashEmbedder(), dir)
    expect(built.repaired).toBe('vectors/manifest.json is unreadable')
    expect(await wordingWorks()).toBe(true)
    expect(readFileSync(join(dir, 'kept.txt'), 'utf8')).toBe('mine')
    expect(readdirSync(join(dir, '..'))).toEqual(['voice'])
    expect((await updateVoiceFor(TALKS, hashEmbedder(), dir)).repaired).toBeUndefined()
  })

  test('a build never calls a torn index current, and one that fails leaves the index in use alone', async () => {
    expect((await buildVoiceIndex(TALKS, hashEmbedder(), dir)).current).toBe(true)
    const failing = { ...hashEmbedder(), embed: async () => { throw new Error('disk full') } }
    await expect(buildVoiceIndex([...TALKS, talk('300', 'ada', [[true, 'morning all']])], failing, dir)).rejects.toThrow('disk full')
    expect(await wordingWorks()).toBe(true)
    expect(existsSync(`${dir}.building-${process.pid}`)).toBe(false)
    tear()
    expect((await buildVoiceIndex(TALKS, hashEmbedder(), dir)).current).toBeUndefined()
    expect(await wordingWorks()).toBe(true)
  })

  test('the newest message is by date, however its date is written', () => {
    const at = (value: string) => ({ at: value }) as never
    expect(newestAt([at('Wed Dec 09 19:38:36 +0000 2026'), at('2026-12-28T00:40:27.044Z')])).toBe('2026-12-28T00:40:27.044Z')
  })

  test('one background rebuild starts, says so, and another waits out the grace', () => {
    let started = 0
    let now = Date.parse('2026-12-28T01:00:00Z')
    Object.assign(voiceRepairDeps, { now: () => now, start: () => void started++ })
    const said: string[] = []
    expect(repairVoiceIndex('torn', (line) => said.push(line))).toBe(true)
    now += 60_000
    expect(repairVoiceIndex('torn', (line) => said.push(line))).toBe(false)
    expect(started).toBe(1)
    expect(said[0]).toContain('rebuilding it in the background')
    expect(said[1]).toContain('started 1 min ago')
    now += VOICE_REPAIR_GRACE_MS
    expect(repairVoiceIndex('torn')).toBe(true)
    process.env.LOG_VOICE_REPAIR = 'off'
    now += VOICE_REPAIR_GRACE_MS * 2
    expect(repairVoiceIndex('torn', (line) => said.push(line))).toBe(false)
    expect(said[2]).toContain('rebuild it with `log voice index`')
    expect(started).toBe(2)
  })
})
