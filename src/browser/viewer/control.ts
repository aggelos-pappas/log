import { createHmac, timingSafeEqual } from 'node:crypto'
import { viewerDescriptor, viewerOwner } from './client'
import type { ViewerDescriptor } from './types'

export const CONTROL_SECONDS = 12 * 3600
const CONTROL = /^(\d{10})\.([A-Za-z0-9_-]{43})$/

function signature(descriptor: ViewerDescriptor, account: string, until: number): string {
  return createHmac('sha256', descriptor.token).update(`${account}\n${descriptor.generation}\n${until}`).digest('base64url')
}

function currentDescriptor(account: string): ViewerDescriptor | null {
  const owner = viewerOwner(account)
  return owner ? viewerDescriptor(owner) : null
}

export function controlToken(account: string, seconds: number = CONTROL_SECONDS, now: number = Date.now()): { control: string; generation: string; expiresIn: number } | null {
  const descriptor = currentDescriptor(account)
  if (!descriptor) return null
  const ttl = Math.max(60, Math.min(Math.floor(seconds), CONTROL_SECONDS))
  const until = Math.floor(now / 1000) + ttl
  return { control: `${until}.${signature(descriptor, account, until)}`, generation: descriptor.generation, expiresIn: ttl }
}

export function controlDescriptor(account: string, control: string, now: number = Date.now()): ViewerDescriptor | null {
  const parts = CONTROL.exec(control)
  if (!parts) return null
  const until = Number(parts[1])
  if (until * 1000 <= now) return null
  const descriptor = currentDescriptor(account)
  if (!descriptor) return null
  const want = Buffer.from(signature(descriptor, account, until))
  const given = Buffer.from(parts[2])
  return want.length === given.length && timingSafeEqual(want, given) ? descriptor : null
}
