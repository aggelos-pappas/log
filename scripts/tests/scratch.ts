import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const NAME = 'logCliTestRuns'
const OWNED = new RegExp(`^${NAME}-(\\d+)-`)

export function pidRuns(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

export function removeQuietly(folder: string): boolean {
  try {
    rmSync(folder, { recursive: true, force: true })
    return true
  } catch {
    return false
  }
}

export function makeScratch(parent: string, pid: number = process.pid): string {
  return mkdtempSync(join(parent, `${NAME}-${pid}-`))
}

export function sweepScratch(parent: string, runs: (pid: number) => boolean = pidRuns): string[] {
  return readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, pid: Number(OWNED.exec(entry.name)?.[1] ?? 0) }))
    .filter(({ pid }) => pid > 0 && !runs(pid))
    .filter(({ name }) => removeQuietly(join(parent, name)))
    .map(({ name }) => name)
}
