import { join } from 'node:path'
import { findPlatformAccount, platformGate, recordPlatformSession, runPlatformEngine, runPlatformEngineLive } from '../../../platformKit/session/index'
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate, PlatformShape } from '../../../platformKit/session/index'
import type { AccountStore } from '../../../accounts/store/index'

export const TELEGRAM_PLATFORM: PlatformShape = {
  platform: 'telegram',
  accountPlatform: 'TELEGRAM',
  label: 'Telegram',
  engine: join(import.meta.dir, '..', '..', '..', '..', 'python', 'telegramApi', 'engine.py'),
  sessionCookies: [],
  sessionStorage: { origin: 'https://web.telegram.org', keys: ['account1'] }
}

export const TELEGRAM_COOKIE_DOMAIN = '.telegram.org'

export function findTelegramAccount(store: AccountStore, ref: string): Promise<PlatformAccount> {
  return findPlatformAccount(store, TELEGRAM_PLATFORM, ref)
}

export function telegramGate(account: PlatformAccount): PlatformGate {
  return platformGate(account, TELEGRAM_PLATFORM)
}

export function runTelegramEngine(account: PlatformAccount, spec: PlatformEngineSpec): PlatformEngineRun {
  return runPlatformEngine(TELEGRAM_PLATFORM, account, spec)
}

export function runTelegramEngineLive(account: PlatformAccount, spec: PlatformEngineSpec, onLive: (event: Record<string, unknown>) => void): Promise<PlatformEngineRun> {
  return runPlatformEngineLive(TELEGRAM_PLATFORM, account, spec, onLive)
}

export function recordTelegramSession(store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date): Promise<string[]> {
  return recordPlatformSession(store, TELEGRAM_PLATFORM, account, run, now, TELEGRAM_COOKIE_DOMAIN)
}
