import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const python = process.env.LOG_PYTHON || 'python'
const root = join(import.meta.dir, '..', '..', '..', 'python')

test('every search field the snapshot resolver returns can be activated', () => {
  const run = spawnSync(python, ['-m', 'unittest', 'session.inspectActivationTest'], { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  if (run.status !== 0) throw new Error(`${run.stdout}\n${run.stderr}`)
  expect(run.status).toBe(0)
}, 120_000)
