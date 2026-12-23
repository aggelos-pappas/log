import { expect, test } from 'bun:test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase } from '../../storage/schema/index'
import { putState } from '../../storage/state/index'
import type { Conversation } from '../../search/conversations/types'
import { PASS_RETRY_MS, PASS_SCOPE, PASS_VOICE_MISSED } from '../types'
import { VoiceGuard, voiceMissedOf } from './voiceGuard'

const world = () => openDatabase(join(mkdtempSync(join(tmpdir(), 'voiceGuard')), 'log.db'))
const read = (chatId: string): Conversation[] => [{ conversationId: chatId } as unknown as Conversation]
const working = { flush: async () => undefined, close: async () => undefined }

test('one chat that always fails does not hold back the others', async () => {
  const on = world()
  putState(PASS_SCOPE, PASS_VOICE_MISSED, { chatIds: ['bad', 'b', 'c'] }, 1, on)
  let now = 1
  const guard = new VoiceGuard(on, { read, clock: () => now, make: () => ({ ...working, add: async (list) => {
    if (list[0].conversationId === 'bad') throw new Error('broken')
    return { embedded: 1 }
  } }) })
  for (let n = 0; n < 3; n++) {
    await guard.retryMissed()
    now += PASS_RETRY_MS + 1
  }
  expect(voiceMissedOf(on)).toEqual(['bad'])
  on.close()
})

test('a voice index that never answers gives the pass back and keeps the chat', async () => {
  const on = world()
  const guard = new VoiceGuard(on, { read, waitMs: 20, make: () => ({ ...working, add: () => new Promise(() => undefined) }) })
  expect(await guard.add('a', read('a'))).toBe(0)
  expect(guard.problem()).toContain("didn't answer")
  expect(voiceMissedOf(on)).toEqual(['a'])
  on.close()
})

test('a chat added but never written is kept when the stage closes', async () => {
  const on = world()
  const guard = new VoiceGuard(on, { read, make: () => ({ ...working, add: async () => ({ embedded: 1 }) }) })
  await guard.add('a', read('a'))
  await guard.close()
  expect(voiceMissedOf(on)).toEqual(['a'])
  await guard.retryMissed()
  expect(voiceMissedOf(on)).toEqual([])
  on.close()
})
