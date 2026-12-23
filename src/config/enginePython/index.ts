import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'

const CIPHER_PROBE = "import importlib.util as u,sys;sys.exit(0 if any(u.find_spec(n) for n in ('cryptography','Cryptodome','Crypto')) else 1)"
const PROBE_MS = 5_000

export interface EnginePythonDeps {
  env?: Record<string, string | undefined>
  exists?: (path: string) => boolean
  opensStore?: (python: string) => boolean
  windows?: boolean
}

export function pythonsOnPath(env: Record<string, string | undefined> = process.env, exists: (path: string) => boolean = existsSync, windows = process.platform === 'win32'): string[] {
  const path = Object.entries(env).find(([name]) => name.toLowerCase() === 'path')?.[1] ?? ''
  const found = path.split(delimiter).filter(Boolean).filter((dir) => !/[\\/]WindowsApps[\\/]?$/i.test(dir)).map((dir) => join(dir, windows ? 'python.exe' : 'python')).filter(exists)
  return [...new Set(found)]
}

function opensStore(python: string): boolean {
  return spawnSync(python, ['-c', CIPHER_PROBE], { windowsHide: true, timeout: PROBE_MS, stdio: 'ignore' }).status === 0
}

export function pickEnginePython(deps: EnginePythonDeps = {}): string {
  const env = deps.env ?? process.env
  if (env.LOG_PYTHON?.trim()) return env.LOG_PYTHON.trim()
  const found = pythonsOnPath(env, deps.exists, deps.windows)
  if (found.length < 2) return 'python'
  return found.find(deps.opensStore ?? opensStore) ?? 'python'
}

let picked: string | null = null

export function enginePython(): string {
  if (process.env.LOG_PYTHON?.trim()) return process.env.LOG_PYTHON.trim()
  picked ??= pickEnginePython()
  return picked
}

export function engineEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const python = enginePython()
  return python === 'python' ? env : { ...env, LOG_PYTHON: python }
}
