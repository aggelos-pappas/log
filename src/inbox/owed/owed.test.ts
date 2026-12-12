import { describe, expect, test } from 'bun:test'
import { mentionsOwner, owedOf, ownerNamesFrom, rankOwed } from './client'
import type { OwedMessage } from './types'

const me = ownerNamesFrom(['robinvale'], ['Robin Vale'], ['1434443116663930960'])
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 12, 6, 0) + minutes * 60_000).toISOString()
const them = (text: string, minutes = 1, extra: Partial<OwedMessage> = {}): OwedMessage => ({ fromOwner: false, text, at: at(minutes), senderLabel: 'Sam', bot: false, ...extra })
const mine = (text: string, minutes = 0): OwedMessage => ({ fromOwner: true, text, at: at(minutes), senderLabel: null, bot: false })

describe('who the owner owes a reply (#552)', () => {
  test('a question or an ask in a DM puts it first; a plain last word waits', () => {
    expect(owedOf('dm', [mine('hey'), them('can you send it over tonight?')], me)?.tier).toBe('asked')
    expect(owedOf('dm', [mine('hey'), them('Kai asked me to touch base with you')], me)?.tier).toBe('asked')
    expect(owedOf('dm', [mine('hey'), them('sounds good')], me)?.tier).toBe('waiting')
  })

  test('a question mark inside a link is not a question', () => {
    expect(owedOf('dm', [mine('hey'), them('https://www.instagram.com/reel/abc/?evlk=1')], me)?.tier).toBe('noise')
  })

  test('a group that names or @s the owner counts as waiting on him, by name, handle or id', () => {
    expect(owedOf('group', [them('where is robin at today', 1, { senderLabel: 'Kai' })], me)).toMatchObject({ tier: 'asked', who: 'Kai' })
    expect(owedOf('group', [them('ping @robinvale')], me)?.tier).toBe('asked')
    expect(owedOf('channel', [them('r we still doing this <@1434443116663930960>')], me)?.tier).toBe('asked')
    expect(owedOf('group', [them('gm all'), them('anyone around?')], me)?.tier).toBe('chatter')
  })

  test('a name inside another word is not a mention', () => {
    expect(mentionsOwner('the robinson case is closed', me)).toBe(false)
    expect(mentionsOwner('a robins nest', me)).toBe(false)
  })

  test('bot notices, bare links and broadcasts sit at the bottom', () => {
    expect(owedOf('dm', [them('Your code is 1234', 1, { bot: true })], me)?.tier).toBe('noise')
    expect(owedOf('group', [them('https://x.com/a/status/1')], me)?.tier).toBe('noise')
    expect(owedOf('dm', [them('# Server rules\nBe kind. Have fun?')], me)?.tier).toBe('noise')
    expect(owedOf('dm', [them('Hello, your access is limited', 1, { senderLabel: 'Discord' })], me)?.tier).toBe('noise')
  })

  test('nothing is owed once the owner has written after them', () => {
    expect(owedOf('group', [them('where is robin?'), mine('here', 5)], me)).toBeNull()
  })

  test('the last fortnight comes first, asks before waits before group talk', () => {
    const now = Date.parse(at(0))
    const day = 24 * 60 * 60_000
    const item = (tier: 'asked' | 'waiting' | 'chatter', ago: number) => ({ owed: { tier, why: '', said: '', who: null, at: '' }, lastAt: new Date(now - ago).toISOString(), tier, ago })
    const ranked = rankOwed([item('chatter', day), item('asked', 40 * day), item('waiting', 2 * day), item('asked', 3 * day)], now)
    expect(ranked.map((r) => `${r.tier}:${r.ago / day}`)).toEqual(['asked:3', 'waiting:2', 'chatter:1', 'asked:40'])
  })
})
