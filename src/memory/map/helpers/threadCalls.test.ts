import { expect, test } from 'bun:test'
import { threadCallOf } from './threadCalls'

test('normalizes saved Discord start and end notices', () => {
  expect(threadCallOf('discord', '> *Started a call.*')).toEqual({ platform: 'discord', status: 'started' })
  expect(threadCallOf('Discord', '> *Call ended*')).toEqual({ platform: 'discord', status: 'ended' })
})

test('does not interpret conversation text or apply one platform’s adapter to another', () => {
  expect(threadCallOf('discord', 'I started a call.')).toBeNull()
  expect(threadCallOf('discord', '> *Started a call.*\nThat was fun.')).toBeNull()
  expect(threadCallOf('instagram', '> *Started a call.*')).toBeNull()
})
