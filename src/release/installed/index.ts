import { existsSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { packageFacts } from '../version/index'

const PACKAGE_NAME = packageFacts().name

export function installedLink(env: Record<string, string | undefined> = process.env): string {
  return env.LOG_INSTALLED_LINK?.trim() || join(env.BUN_INSTALL?.trim() || join(homedir(), '.bun'), 'install', 'global', 'node_modules', ...PACKAGE_NAME.split('/'))
}

export function realFolder(path: string): string | null {
  try {
    return realpathSync(path)
  } catch {
    return null
  }
}

export function installedRoot(link: string = installedLink()): string | null {
  const root = realFolder(link)
  return root && existsSync(join(root, 'bin', 'logMcp.ts')) ? root : null
}

export function sameFolder(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const plain = (path: string) => {
    const real = resolve(realFolder(path) ?? path)
    return process.platform === 'win32' ? real.toLowerCase() : real
  }
  return plain(a) === plain(b)
}

export function isWorktree(root: string): boolean {
  const git = join(root, '.git')
  return existsSync(git) && !statSync(git).isDirectory()
}

export function versionAt(root: string): string | null {
  try {
    return packageFacts(root).version
  } catch {
    return null
  }
}

export function rootFollower(startRoot: string, installed: () => string | null = installedRoot): { current: () => string; refresh: () => boolean } {
  const follows = sameFolder(startRoot, installed())
  let root = startRoot
  return {
    current: () => root,
    refresh() {
      const next = follows ? installed() : null
      if (!next || sameFolder(next, root)) return false
      root = next
      return true
    },
  }
}
