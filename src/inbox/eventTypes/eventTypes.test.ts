import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { KNOWN_TYPES } from '../store/types'

test("every event Instagram's watcher sends is a known one", () => {
  const engine = readFileSync(join(import.meta.dir, '../../../python/instagramApi/engine.py'), 'utf8')
  const sent = [...engine.matchAll(/emit\(\{"type": "(\w+)"/g)].map((found) => found[1])
  expect(sent).toContain('socket')
  expect(sent.filter((type) => !KNOWN_TYPES.instagram.includes(type))).toEqual([])
})
