import { createAccountStore } from '../../accounts/store/index'
import { discordGate, findDiscordAccount, runDiscordEngineLive } from '../../discord/account/session/index'
import { findInstagramAccount, instagramGate, runInstagramEngineLive } from '../../instagram/account/session/index'
import { findTelegramAccount, runTelegramEngineLive, telegramGate } from '../../telegram/account/session/index'
import { findTwitterAccount, runTwitterEngineLive, twitterGate } from '../../twitter/account/session/index'
import type { EngineAnswer, EngineSaid, LivePlatform, MessageAsk } from './types'

export const failedMs = 60_000

const stoppingCodes = new Set(['rateLimited', 'sessionDead', 'sessionMismatch', 'challenged', 'governorBlocked'])
const lines = new Map<string, Promise<void>>()
const restingUntil = new Map<string, number>()

type Run = (name: string, action: 'pictures' | 'faces', messages: readonly MessageAsk[]) => Promise<EngineSaid | null>

const runs: Readonly<Record<LivePlatform, Run>> = {
  telegram: async (name, action, messages) => {
    const account = await findTelegramAccount(createAccountStore(), name)
    return telegramGate(account).ok ? (await runTelegramEngineLive(account, { action, messages }, () => undefined)).answer : null
  },
  discord: async (name, action, messages) => {
    const account = await findDiscordAccount(createAccountStore(), name)
    return discordGate(account).ok ? (await runDiscordEngineLive(account, { action, messages }, () => undefined)).answer : null
  },
  instagram: async (name, action, messages) => {
    const account = await findInstagramAccount(createAccountStore(), name)
    return instagramGate(account).ok ? (await runInstagramEngineLive(account, { action, messages }, () => undefined)).answer : null
  },
  twitter: async (name, action, messages) => {
    const account = await findTwitterAccount(createAccountStore(), name)
    return twitterGate(account).ok ? (await runTwitterEngineLive(account, { action, messages: [...messages] }, () => undefined)).answer : null
  },
}

export const report = (owner: string, why: string): void => void process.stderr.write(`livePicture ${owner}: ${why}\n`)

export function restAfter(owner: string, answer: EngineSaid | null): number {
  if (!answer) return Infinity
  if (Array.isArray(answer.missed)) report(owner, `missed: ${answer.missed.join('; ')}`)
  if (answer.ok) return 0
  report(owner, `${answer.code}: ${answer.detail ?? ''}`)
  return stoppingCodes.has(String(answer.code)) ? Infinity : failedMs
}

export async function askEngine(platform: LivePlatform, name: string, action: 'pictures' | 'faces', messages: readonly MessageAsk[]): Promise<EngineAnswer> {
  const answer = await runs[platform](name, action, messages)
  return { answer, restMs: restAfter(`${platform} ${name}`, answer) }
}

export function inLine<T extends { restMs: number }>(owner: string, ask: () => Promise<T>, heard: (answer: T | null) => Promise<void> | void): void {
  const turn = async (): Promise<void> => {
    const resting = (restingUntil.get(owner) ?? 0) > Date.now()
    let restMs = 0
    const answer = resting ? null : await ask().catch((error: unknown): null => {
      report(owner, String(error))
      restMs = failedMs
      return null
    })
    restMs ||= answer?.restMs ?? 0
    if (restMs) restingUntil.set(owner, Date.now() + restMs)
    await heard(answer)
  }
  lines.set(owner, (lines.get(owner) ?? Promise.resolve()).then(turn).catch((error: unknown) => report(owner, String(error))))
}
