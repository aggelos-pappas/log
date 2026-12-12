import { describe, expect, test } from 'bun:test'
import { amountIn, asksMoney, moneyFollowUpAsk, moneyOf } from './client'
import type { MoneyLine } from './types'

const day = 24 * 60 * 60_000
const now = Date.UTC(2026, 11, 12, 6, 0)
const ago = (days: number) => new Date(now - days * day).toISOString()
const mine = (text: string, days: number): MoneyLine => ({ fromOwner: true, text, at: ago(days) })
const theirs = (text: string, days: number): MoneyLine => ({ fromOwner: false, text, at: ago(days) })
const none = { facts: [], stage: null }

describe('money messages nobody answered (#553)', () => {
  test('a chase for money he wrote last, quiet 3+ days, is flagged with the amount', () => {
    const flag = moneyOf([theirs('ill send it tonight', 12), mine('yo still havent got the 190 usdc', 9), mine('this is the last time ill ask', 8)], none, now)
    expect(flag).toMatchObject({ amount: '190 usdc', quietDays: 8, chases: 2, because: ['said'] })
    expect(flag?.asked).toBe('yo still havent got the 190 usdc')
  })

  test('not flagged when they answered, when it is under 3 days, or when it is not about money', () => {
    expect(moneyOf([mine('still havent got the 190 usdc', 9), theirs('sending now', 8)], none, now)).toBeNull()
    expect(moneyOf([mine('still havent got the 190 usdc', 1)], none, now)).toBeNull()
    expect(moneyOf([mine('cheers lad 17k views is mad', 9)], none, now)).toBeNull()
  })

  test('talking about money is not asking for it', () => {
    expect(asksMoney('i ran it with about $60 of credits')).toBe(false)
    expect(asksMoney('yo you said you wanted to see what i do editing wise')).toBe(false)
    expect(asksMoney('the price is £159 a month')).toBe(true)
    expect(asksMoney('would you be up for sponsoring the project instead')).toBe(true)
    expect(asksMoney('send me 40$ USDC which you owe me')).toBe(true)
  })

  test('a deal stage or a money fact counts when the thread holds the ask', () => {
    const lines = [theirs("didn't get the money yet", 20), mine('on it, give me a day', 19), mine('appreciate it', 18)]
    expect(moneyOf(lines, none, now)).toBeNull()
    expect(moneyOf(lines, { facts: [], stage: 'callBooked' }, now)).toMatchObject({ because: ['stage'], asked: "didn't get the money yet" })
  })

  test('amounts come with their currency, not bare counts', () => {
    expect(amountIn('send the $250 over')).toBe('$250')
    expect(amountIn('its 40$ USDC')).toBe('40$')
    expect(amountIn('got 1,000 views')).toBeNull()
  })

  test('the follow-up is a gated draft for the owner to approve, never a send', () => {
    const ask = moneyFollowUpAsk({ platform: 'discord', account: 'main', with: 'Sam', conversationIds: ['123'], asked: 'still havent got the 190 usdc', amount: '190 usdc', at: ago(8), quietDays: 8, chases: 2, because: ['said'], stage: null })
    expect(ask).toContain('for me to approve')
    expect(ask).toContain('gate the draft with `voice`')
    expect(ask).toContain('inboxClaim')
  })
})
