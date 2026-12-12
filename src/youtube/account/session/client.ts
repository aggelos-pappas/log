import { join } from 'node:path'
import { findPlatformAccount, platformGate, recordPlatformSession, runPlatformEngine } from '../../../platformKit/session/index'
import type { PlatformAccount, PlatformEngineRun, PlatformEngineSpec, PlatformGate, PlatformShape } from '../../../platformKit/session/index'
import type { AccountStore } from '../../../accounts/store/index'

export const YOUTUBE_PLATFORM: PlatformShape = {
  platform: 'youtube',
  accountPlatform: 'YOUTUBE',
  label: 'YouTube',
  engine: join(import.meta.dir, '..', '..', '..', '..', 'python', 'youtubeApi', 'engine.py'),
  sessionCookies: ['SAPISID', '__Secure-3PAPISID', 'SID', 'HSID', 'SSID', 'APISID', 'LOGIN_INFO']
}

export const YOUTUBE_COOKIE_DOMAIN = '.youtube.com'

export function findYoutubeAccount(store: AccountStore, ref: string): Promise<PlatformAccount> {
  return findPlatformAccount(store, YOUTUBE_PLATFORM, ref)
}

export function youtubeGate(account: PlatformAccount): PlatformGate {
  return platformGate(account, YOUTUBE_PLATFORM)
}

export function runYoutubeEngine(account: PlatformAccount, spec: PlatformEngineSpec): PlatformEngineRun {
  return runPlatformEngine(YOUTUBE_PLATFORM, account, spec)
}

export function recordYoutubeSession(store: AccountStore, account: PlatformAccount, run: PlatformEngineRun, now: Date): Promise<string[]> {
  return recordPlatformSession(store, YOUTUBE_PLATFORM, account, run, now, YOUTUBE_COOKIE_DOMAIN)
}
