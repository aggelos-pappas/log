import { beforeEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { replaceHungOwners } from '../relay/index'
import { db } from '../store/index'
import { claimWatcher, ensureLiveWatchers, NOT_OURS_STARTED_AT, releaseWatcher, stopStaleWatchers } from './index'

const START = Date.parse('2026-12-22T00:00:00.000Z')
const at = (ms: number): string => new Date(START + ms).toISOString()
const OWNER = 4545
const fileOf = (): string => join(process.env.LOG_INBOX_STATE!, 'slack', 'fakeTwin', 'watch.pid')

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), 'identity'))
})

function owned(): void {
  expect(claimWatcher('slack', 'fakeTwin', OWNER, () => false, new Date(START))).toMatchObject({ ok: true })
  db().prepare("UPDATE owners SET status = 'live', pidStartedAt = ? WHERE platform = 'slack'").run(at(0))
}

function put(pid: number, ms: number): void {
  mkdirSync(join(fileOf(), '..'), { recursive: true })
  writeFileSync(fileOf(), String(pid))
  utimesSync(fileOf(), (START + ms) / 1000, (START + ms) / 1000)
}

const rowStatus = (): string => (db().prepare("SELECT status FROM owners WHERE platform = 'slack'").get() as { status: string }).status

function twice(alive: (pid: number) => boolean, startedOf: (pid: number) => string | null, kill: (pid: number) => void): string[] {
  replaceHungOwners('slack', ['fakeTwin'], START + 120_000, alive, kill, startedOf)
  return replaceHungOwners('slack', ['fakeTwin'], START + 140_000, alive, kill, startedOf)
}

describe('only the watcher itself is ever stopped', () => {
  test('a process whose start time cannot be read is neither killed nor replaced', () => {
    owned()
    const killed: number[] = []
    expect(twice(() => true, () => null, (pid) => void killed.push(pid))).toEqual([])
    expect(killed).toEqual([])
    expect(rowStatus()).toBe('live')
  })

  test("a system process that took the pid isn't killed and doesn't block the start", () => {
    owned()
    const killed: number[] = []
    expect(twice(() => true, () => NOT_OURS_STARTED_AT, (pid) => void killed.push(pid))).toEqual(['fakeTwin'])
    expect(ensureLiveWatchers('slack', ['fakeTwin'], () => 77, () => true, () => NOT_OURS_STARTED_AT, (pid) => void killed.push(pid), START + 150_000)).toEqual(['fakeTwin'])
    expect(killed).toEqual([])
  })

  test('an owner that survives the kill keeps the account, told once', () => {
    owned()
    expect(twice(() => true, () => at(0), () => undefined)).toEqual([])
    replaceHungOwners('slack', ['fakeTwin'], START + 200_000, () => true, () => undefined, () => at(0))
    replaceHungOwners('slack', ['fakeTwin'], START + 220_000, () => true, () => undefined, () => at(0))
    expect(rowStatus()).toBe('live')
    expect(claimWatcher('slack', 'fakeTwin', 77, () => true, new Date(START + 230_000), () => at(0))).toEqual({ ok: false, holder: OWNER })
    expect(db().prepare("SELECT COUNT(*) AS n FROM alerts WHERE kind = 'hungOwnerSurvived'").get()).toEqual({ n: 1 })
  })

  test('an owner that beats between the check and the kill is left alone', () => {
    owned()
    const killed: number[] = []
    replaceHungOwners('slack', ['fakeTwin'], START + 120_000, () => true, (pid) => void killed.push(pid), () => at(0))
    replaceHungOwners('slack', ['fakeTwin'], START + 140_000, () => true, (pid) => void killed.push(pid), () => {
      db().prepare("UPDATE owners SET heartbeat = ? WHERE platform = 'slack'").run(at(139_000))
      return at(0)
    })
    expect(killed).toEqual([])
  })

  test('a first reading from before a long sleep has to be made again', () => {
    owned()
    const killed: number[] = []
    replaceHungOwners('slack', ['fakeTwin'], START + 120_000, () => true, (pid) => void killed.push(pid), () => at(0))
    expect(replaceHungOwners('slack', ['fakeTwin'], START + 8 * 3_600_000, () => true, (pid) => void killed.push(pid), () => at(0))).toEqual([])
    expect(killed).toEqual([])
  })

  test('a server that ran a watch and ended it lives on when the next watcher starts', () => {
    owned()
    releaseWatcher('slack', 'fakeTwin', OWNER)
    expect(existsSync(fileOf())).toBe(false)
    put(OWNER, 0)
    const killed: number[] = []
    expect(ensureLiveWatchers('slack', ['fakeTwin'], () => 77, () => true, () => at(0), (pid) => void killed.push(pid), START + 600_000)).toEqual(['fakeTwin'])
    expect(killed).toEqual([])
  })

  test("another program that takes a just-dead owner's pid is never written down as ours, so a later code update leaves it alone", () => {
    owned()
    put(78, 0)
    const other = () => at(20_000)
    const killed: number[] = []
    expect(ensureLiveWatchers('slack', ['fakeTwin'], () => 77, (pid) => pid === OWNER, other, (pid) => void killed.push(pid), START + 30_000)).toEqual([])
    expect(readFileSync(fileOf(), 'utf8').trim()).toBe('78')
    put(OWNER, 30_000)
    stopStaleWatchers('slack', ['fakeTwin'], START + 90_000, () => true, (pid) => void killed.push(pid), other)
    expect(killed).toEqual([])
  })

  test("a code update doesn't stop another program that took the dead owner's pid", () => {
    owned()
    put(78, 100_000)
    const killed: number[] = []
    stopStaleWatchers('slack', ['fakeTwin'], START + 200_000, () => true, (pid) => void killed.push(pid), (pid) => (pid === OWNER ? at(90_000) : at(100_000)))
    expect(killed).toEqual([78])
  })
})
