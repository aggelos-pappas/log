import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { INDEX_BUSY, INDEX_DAMAGED, INDEX_LOCK_STALE_MS, INDEX_LOCK_WAIT_MS } from '../types'

export function writeFileAtomic(path: string, data: string): void {
  const temp = join(dirname(path), `.${basename(path)}.${process.pid}.${Date.now()}.tmp`)
  const fd = openSync(temp, 'w')
  try {
    writeSync(fd, data)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  try {
    renameSync(temp, path)
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }
}

export async function replaceDirAtomic(path: string, write: (temp: string) => Promise<void>): Promise<void> {
  const stamp = `${process.pid}.${Date.now()}`
  const temp = `${path}.${stamp}.new`
  const old = `${path}.${stamp}.old`
  rmSync(temp, { recursive: true, force: true })
  try {
    await write(temp)
  } catch (error) {
    rmSync(temp, { recursive: true, force: true })
    throw error
  }
  if (existsSync(path)) renameSync(path, old)
  try {
    renameSync(temp, path)
  } catch (error) {
    if (existsSync(old) && !existsSync(path)) renameSync(old, path)
    rmSync(temp, { recursive: true, force: true })
    throw error
  }
  rmSync(old, { recursive: true, force: true })
}

export class IndexDamaged extends Error {
  code = INDEX_DAMAGED
  file: string
  constructor(file: string, cause: unknown) {
    super(`the search index file ${basename(file)} is damaged (${cause instanceof Error ? cause.message : String(cause)}): run \`log search index --saved --rebuild\` to build it again from saved conversations; nothing is read from any platform`)
    this.file = file
  }
}

export function readIndexJson<T>(path: string): T {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch (error) {
    throw new IndexDamaged(path, error)
  }
}

export function indexReadable(dir: string): boolean {
  for (const file of ['chunks.json', 'model.json', join('bm25', 'vocab.json'), join('bm25', 'params.json')]) {
    const path = join(dir, file)
    if (!existsSync(path)) return false
    try {
      JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      return false
    }
  }
  return true
}

function holderAlive(lock: string): boolean {
  try {
    const [pid] = readFileSync(lock, 'utf8').split(' ')
    if (Date.now() - statSync(lock).mtimeMs > INDEX_LOCK_STALE_MS) return false
    process.kill(Number(pid), 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException)?.code === 'EPERM'
  }
}

export async function withIndexLock<T>(dir: string, work: () => Promise<T>, waitMs = INDEX_LOCK_WAIT_MS): Promise<T> {
  const lock = `${dir}.lock`
  mkdirSync(dirname(lock), { recursive: true })
  const until = Date.now() + waitMs
  for (;;) {
    try {
      const fd = openSync(lock, 'wx')
      writeSync(fd, `${process.pid} ${new Date().toISOString()}`)
      closeSync(fd)
      break
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (!holderAlive(lock)) {
        rmSync(lock, { force: true })
        continue
      }
      if (Date.now() > until) throw Object.assign(new Error(`another process is writing the search index (${lock}); try again when it finishes`), { code: INDEX_BUSY })
      await Bun.sleep(250)
    }
  }
  try {
    return await work()
  } finally {
    rmSync(lock, { force: true })
  }
}
