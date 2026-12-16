import { channelWordsOf, lastWordOf, waitingOf } from '../lastWord/index.ts'
import { rankOwed } from '../owed/index.ts'
import { readMoneyUnanswered } from '../money/index.ts'
import type { MoneyFlag } from '../money/index.ts'
import type { LastWord } from '../lastWord/index.ts'
import { db } from '../store/index.ts'
import { sinceOf } from '../senders/index.ts'
import { readLocalAccounts } from '../../accounts/store/helpers/localAccounts.ts'
import { WAITING_DEFAULT_SINCE, WAITING_PREVIEW_CHARS } from './types.ts'
import type { WaitingOptions, WaitingReport, WaitingRow } from './types.ts'

const rowOf = (w: LastWord): WaitingRow => ({ who: w.with, platform: w.platform, account: w.account, kind: w.kind, said: (w.theyReacted ? `(reacted ${w.theyReacted})` : (w.owed?.said ?? w.lastText)).replace(/\s+/g, ' ').trim().slice(0, WAITING_PREVIEW_CHARS), at: w.lastAt, ...(w.owed && !w.followUp ? { owed: w.owed.tier, why: w.owed.why, ...(w.kind !== 'dm' && w.owed.who ? { saidBy: w.owed.who } : {}) } : {}) })

export function waitingFrom(words: readonly LastWord[], options: WaitingOptions = {}, money: readonly MoneyFlag[] = []): WaitingReport {
  const since = sinceOf(options.since ?? WAITING_DEFAULT_SINCE, options.now)
  const limit = Math.max(1, options.limit ?? 200)
  const yours = options.accounts?.length ? new Set(options.accounts.map((a) => a.toLowerCase())) : null
  const kept = words.filter((w) => (!yours || yours.has(w.account.toLowerCase())) && (!options.platform || w.platform === options.platform) && (!options.account || w.account.toLowerCase() === options.account.replace(/^@/, '').toLowerCase()) && (!since || w.lastAt >= since))
  const { waiting: unranked, followUps } = waitingOf(kept)
  const waiting = rankOwed(unranked, options.now?.getTime())
  const platforms = [...new Set([...waiting, ...followUps].map((w) => w.platform))].sort()
  return {
    source: 'waitingOnYou',
    readFrom: 'log.db',
    since,
    waiting: waiting.slice(0, limit).map(rowOf),
    followUps: followUps.slice(0, limit).map(rowOf),
    money: money.filter((m) => (!yours || yours.has(m.account.toLowerCase())) && (!options.platform || m.platform === options.platform) && (!options.account || m.account.toLowerCase() === options.account.toLowerCase())).slice(0, limit),
    byPlatform: platforms.map((platform) => ({ platform, waiting: waiting.filter((w) => w.platform === platform).length, followUps: followUps.filter((w) => w.platform === platform).length })),
  }
}

export function configuredAccounts(): string[] {
  return readLocalAccounts().map((r) => String(r.accountName ?? r.name ?? '')).filter(Boolean)
}

export function readWaiting(options: WaitingOptions = {}): WaitingReport {
  const query = { ...(options.platform ? { platform: options.platform } : {}), ...(options.account ? { account: options.account } : {}) }
  return waitingFrom([...lastWordOf(query), ...channelWordsOf(query)], { accounts: configuredAccounts(), ...options }, readMoneyUnanswered({ ...query, ...(options.now ? { now: options.now.getTime() } : {}) }))
}

export function readWaitingOutside(platform: string, options: WaitingOptions = {}): WaitingReport {
  const others = db().prepare('SELECT DISTINCT platform FROM chats WHERE platform <> ? ORDER BY platform').all(platform) as { platform: string }[]
  const words = others.flatMap((o) => [...lastWordOf({ platform: o.platform }), ...channelWordsOf({ platform: o.platform })])
  return waitingFrom(words, { accounts: configuredAccounts(), ...options })
}
