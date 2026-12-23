import { join } from 'node:path'
import { findPlatformAccount, platformGate, recordPlatformSession, runPlatformEngine, runPlatformEngineLive } from '../../../platformKit/session/index'
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate, PlatformShape } from '../../../platformKit/session/index'
import type { AccountStore } from '../../../accounts/store/index'

export const GMAIL_PLATFORM: PlatformShape = {
  platform: 'gmail',
  accountPlatform: 'GMAIL',
  label: 'Gmail',
  engine: join(import.meta.dir, '..', '..', '..', '..', 'python', 'gmailApi', 'engine.py'),
  sessionCookies: ['SID', 'HSID', 'SSID', 'APISID', 'SAPISID']
}

export const GMAIL_COOKIE_DOMAIN = '.google.com'

export function findGmailAccount(store: AccountStore, ref: string): Promise<PlatformAccount> {
  return findPlatformAccount(store, GMAIL_PLATFORM, ref)
}

export function gmailGate(account: PlatformAccount): PlatformGate {
  return platformGate(account, GMAIL_PLATFORM)
}

export function runGmailEngine(account: PlatformAccount, spec: PlatformEngineSpec): PlatformEngineRun {
  return runPlatformEngine(GMAIL_PLATFORM, account, spec)
}

export function runGmailEngineLive(account: PlatformAccount, spec: PlatformEngineSpec, onLive: (event: Record<string, unknown>) => void): Promise<PlatformEngineRun> {
  return runPlatformEngineLive(GMAIL_PLATFORM, account, spec, onLive)
}

export function recordGmailSession(store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date): Promise<string[]> {
  return recordPlatformSession(store, GMAIL_PLATFORM, account, run, now, GMAIL_COOKIE_DOMAIN)
}
