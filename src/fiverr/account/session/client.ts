import { join } from 'node:path'
import { findPlatformAccount, platformGate, recordPlatformSession, runPlatformEngine } from '../../../platformKit/session/index'
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate, PlatformShape } from '../../../platformKit/session/index'
import type { AccountStore } from '../../../accounts/store/index'

export const FIVERR_PLATFORM: PlatformShape = {
  platform: 'fiverr',
  accountPlatform: 'FIVERR',
  label: 'Fiverr',
  engine: join(import.meta.dir, '..', '..', '..', '..', 'python', 'fiverrApi', 'engine.py'),
  sessionCookies: []
}

export const FIVERR_COOKIE_DOMAIN = '.fiverr.com'

export function findFiverrAccount(store: AccountStore, ref: string): Promise<PlatformAccount> {
  return findPlatformAccount(store, FIVERR_PLATFORM, ref)
}

export function fiverrGate(account: PlatformAccount): PlatformGate {
  return platformGate(account, FIVERR_PLATFORM)
}

export function runFiverrEngine(account: PlatformAccount, spec: PlatformEngineSpec): PlatformEngineRun {
  return runPlatformEngine(FIVERR_PLATFORM, account, spec)
}

export function recordFiverrSession(store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date): Promise<string[]> {
  return recordPlatformSession(store, FIVERR_PLATFORM, account, run, now, FIVERR_COOKIE_DOMAIN)
}
