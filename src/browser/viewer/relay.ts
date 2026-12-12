import { STREAM_TYPE, TICKET_SECONDS, viewerDeps, viewerDescriptor, viewerInput, viewerOwner, viewerState, viewerTicket } from './client'
import { controlDescriptor, controlToken, CONTROL_SECONDS } from './control'
import { ViewerError } from './types'
import { appendFileSync, mkdirSync } from 'node:fs'
import { logHome } from '../../config/logHome/index.ts'
import { join } from 'node:path'

export const RELAY_SERVICE = 'logBrowserStream'
export const DEFAULT_RELAY_PORT = 47613
export const RELAY_PATH = '/browserStream'
export const RELAY_STATE_PATH = '/browserState'
export const RELAY_INPUT_PATH = '/browserInput'
export const RELAY_CORS: Readonly<Record<string, string>> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Private-Network': 'true',
  'Access-Control-Expose-Headers': 'X-Log-Browser-Generation',
  'Access-Control-Max-Age': '600',
}
const ACCOUNT = /^[A-Za-z0-9_.@+-]{1,128}$/
const TICKET = /^[A-Za-z0-9_-]{16,64}$/

export function relayPort(env: Record<string, string | undefined> = process.env): number {
  const port = Number(env.LOG_BROWSER_STREAM_PORT)
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_RELAY_PORT
}

export function relayOrigin(env: Record<string, string | undefined> = process.env): string {
  return `http://127.0.0.1:${relayPort(env)}`
}

export function relayReachableOrigin(env: Record<string, string | undefined> = process.env): string | null {
  const given = env.LOG_BROWSER_STREAM_URL?.trim()
  if (!given) return null
  try {
    const url = new URL(given)
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : null
  } catch {
    return null
  }
}

export function relayCardOrigin(env: Record<string, string | undefined> = process.env): string {
  return relayReachableOrigin(env) ?? relayOrigin(env)
}

function answer(status: number, body: unknown): Response {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...RELAY_CORS, 'Cache-Control': 'no-store', ...(body === null ? {} : { 'Content-Type': 'application/json' }) } })
}

export const RELAY_HITS_FILE = join(logHome(), 'mcp', 'relayHits.jsonl')

export function relayHit(request: Request, status: number, at: Date = new Date()): Record<string, unknown> {
  const url = new URL(request.url)
  return { at: at.toISOString(), method: request.method, path: url.pathname, origin: request.headers.get('origin'), site: request.headers.get('sec-fetch-site'), mode: request.headers.get('sec-fetch-mode'), privateNetwork: request.headers.get('Access-Control-Request-Private-Network'), status }
}

export async function recordedAnswer(request: Request): Promise<Response> {
  const response = await relayAnswer(request)
  try {
    mkdirSync(join(logHome(), 'mcp'), { recursive: true })
    appendFileSync(RELAY_HITS_FILE, `${JSON.stringify(relayHit(request, response.status))}
`)
  } catch {
    return response
  }
  return response
}

export async function relayAnswer(request: Request): Promise<Response> {
  const url = new URL(request.url)
  if (request.method === 'OPTIONS') return answer(204, null)
  if (url.pathname === '/health') return answer(200, { service: RELAY_SERVICE })
  const account = url.searchParams.get('account') ?? ''
  const control = url.searchParams.get('control') ?? ''
  if (url.pathname === RELAY_STATE_PATH || url.pathname === RELAY_INPUT_PATH) return controlAnswer(request, url.pathname, account, control)
  if (request.method !== 'GET') return answer(405, { error: 'browserRouteMissing' })
  if (url.pathname !== RELAY_PATH) return answer(404, { error: 'browserRouteMissing' })
  if (!ACCOUNT.test(account)) return answer(403, { error: 'browserAccessDenied' })
  let ticket = url.searchParams.get('ticket') ?? ''
  let descriptor = null as ReturnType<typeof viewerDescriptor>
  if (control) {
    descriptor = controlDescriptor(account, control)
    if (!descriptor) return answer(403, { error: 'browserAccessDenied' })
    try {
      ticket = (await viewerTicket(account, descriptor.generation)).ticket
    } catch {
      return answer(503, { error: 'browserViewerUnavailable' })
    }
  } else {
    if (!TICKET.test(ticket)) return answer(403, { error: 'browserAccessDenied' })
    const owner = viewerOwner(account)
    descriptor = owner ? viewerDescriptor(owner) : null
  }
  if (!descriptor) return answer(503, { error: 'browserViewerUnavailable' })
  let upstream: Response
  try {
    upstream = await viewerDeps.fetch(`http://127.0.0.1:${descriptor.port}/stream?ticket=${ticket}`, { method: 'GET', redirect: 'error', signal: request.signal })
  } catch {
    return answer(503, { error: 'browserViewerUnavailable' })
  }
  const type = upstream.headers.get('content-type') ?? ''
  if (!upstream.ok || !upstream.body || !type.startsWith(STREAM_TYPE)) {
    await upstream.body?.cancel().catch(() => {})
    return answer(upstream.status === 403 ? 403 : 503, { error: upstream.status === 403 ? 'browserAccessDenied' : 'browserStreamUnavailable' })
  }
  return new Response(upstream.body, { status: 200, headers: { ...RELAY_CORS, 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Log-Browser-Generation': upstream.headers.get('X-Log-Browser-Generation') ?? '' } })
}

async function controlAnswer(request: Request, path: string, account: string, control: string): Promise<Response> {
  if (!ACCOUNT.test(account)) return answer(403, { error: 'browserAccessDenied' })
  const descriptor = controlDescriptor(account, control)
  if (!descriptor) return answer(403, { error: 'browserAccessDenied' })
  try {
    if (path === RELAY_STATE_PATH) {
      if (request.method !== 'GET') return answer(405, { error: 'browserRouteMissing' })
      const { stream: _stream, ...view } = await viewerState(account)
      return answer(200, { view })
    }
    if (request.method !== 'POST') return answer(405, { error: 'browserRouteMissing' })
    const body = (await request.json().catch(() => null)) as { revision?: unknown; event?: unknown } | null
    if (!body) return answer(400, { error: 'browserInputInvalid' })
    const { stream: _stream, ...view } = await viewerInput(account, { generation: descriptor.generation, revision: body.revision, event: body.event })
    return answer(200, { view })
  } catch (error) {
    const code = error instanceof ViewerError ? error.code : 'browserViewerUnavailable'
    return answer(code === 'browserInputInvalid' ? 400 : code === 'browserMissing' ? 404 : 409, { error: code })
  }
}

export const relayDeps: { serve: (port: number) => { stop: (force?: boolean) => void }; probe: (origin: string) => Promise<boolean> } = {
  serve: (port) => Bun.serve({ hostname: '127.0.0.1', port, idleTimeout: 30, fetch: recordedAnswer }),
  probe: async (origin) => {
    try {
      const response = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(1500) })
      const body = (await response.json().catch(() => null)) as { service?: unknown } | null
      return body?.service === RELAY_SERVICE
    } catch {
      return false
    }
  },
}

let running: Promise<boolean> | null = null
let server: { stop: (force?: boolean) => void } | null = null

export const RELAY_WATCH_MS = 5000
let watch: ReturnType<typeof setInterval> | null = null

function watchShared(env: Record<string, string | undefined>): void {
  if (watch) return
  watch = setInterval(() => {
    void (async () => {
      if (server || (await relayDeps.probe(relayOrigin(env)))) return
      try {
        server = relayDeps.serve(relayPort(env))
        if (watch) clearInterval(watch)
        watch = null
      } catch {}
    })()
  }, RELAY_WATCH_MS)
  ;(watch as { unref?: () => void }).unref?.()
}

let runningPort: number | null = null

export function ensureRelay(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  if (running && runningPort !== relayPort(env)) stopRelay()
  runningPort = relayPort(env)
  running ??= (async () => {
    try {
      server = relayDeps.serve(relayPort(env))
      return true
    } catch {
      const shared = await relayDeps.probe(relayOrigin(env))
      if (!shared) running = null
      else watchShared(env)
      return shared
    }
  })()
  return running
}

export function stopRelay(): void {
  if (watch) clearInterval(watch)
  watch = null
  server?.stop(true)
  server = null
  running = null
  runningPort = null
}

export async function relayTicket(account: string, generation: unknown, seconds: number = TICKET_SECONDS, env: Record<string, string | undefined> = process.env): Promise<{ url: string; expiresIn: number } | null> {
  if (!(await ensureRelay(env))) return null
  const given = await viewerTicket(account, generation, seconds)
  return { url: `${relayOrigin(env)}${RELAY_PATH}?account=${encodeURIComponent(account)}&ticket=${given.ticket}`, expiresIn: given.expiresIn }
}

export interface RelayControl {
  origin: string
  account: string
  control: string
  generation: string
  expiresIn: number
}

export async function relayControl(account: string, seconds: number = CONTROL_SECONDS, env: Record<string, string | undefined> = process.env): Promise<RelayControl | null> {
  if (!(await ensureRelay(env))) return null
  const given = controlToken(account, seconds)
  return given ? { origin: relayCardOrigin(env), account, ...given } : null
}
