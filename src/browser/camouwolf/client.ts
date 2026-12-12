import { existsSync } from 'node:fs'
import type { BrowserDriver, BrowserEndpoint, GateResult } from '../driver/index'
import { CAMOUWOLF_PATH_ENV } from './types'

type Env = Record<string, string | undefined>

export interface CamouwolfDriverDeps {
  gate?: (accountId: string) => Promise<GateResult>
  open?: (accountId: string) => Promise<BrowserEndpoint>
  close?: (endpoint: BrowserEndpoint) => Promise<void>
}

const missing = (step: string) => ({ code: 'browserDriverFailed', detail: `the camouwolf driver was given no "${step}" step` })

export function camouwolfPath(env: Env = process.env, exists: (path: string) => boolean = existsSync): string | null {
  const own = env[CAMOUWOLF_PATH_ENV]?.trim()
  return own && exists(own) ? own : null
}

export function camouwolfDriver(deps: CamouwolfDriverDeps = {}): BrowserDriver {
  return {
    name: 'camouwolf',
    async prepare(input) {
      return input.accountName
    },
    async gate(input) {
      if (!deps.gate) throw missing('gate')
      return deps.gate(input.accountId)
    },
    async start(input) {
      if (!deps.open) throw missing('open')
      return deps.open(input.accountId)
    },
    async selfCheck() {
      return { ok: true, failure: null }
    },
    async stop(_input, endpoint) {
      if (deps.close) await deps.close(endpoint)
    }
  }
}
