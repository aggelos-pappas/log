import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { makeScratch, sweepScratch } from './scratch'

test('a sweep removes only the folders of test runs that ended', () => {
  const parent = mkdtempSync(join(tmpdir(), 'scratchSweep'))
  const ended = makeScratch(parent, 111)
  const running = makeScratch(parent, 222)
  const others = ['logCliTestRunsAbc', 'someoneElse-111-x'].map((name) => join(parent, name))
  for (const folder of others) mkdirSync(folder)
  writeFileSync(join(ended, 'log.db'), 'x')
  writeFileSync(join(parent, 'logCliTestRuns-111-file'), 'x')
  expect(sweepScratch(parent, (pid) => pid === 222)).toHaveLength(1)
  expect(existsSync(ended)).toBe(false)
  expect([running, ...others, join(parent, 'logCliTestRuns-111-file')].every((path) => existsSync(path))).toBe(true)
})
