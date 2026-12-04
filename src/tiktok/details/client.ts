import { mkdirSync, realpathSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { PlatformAnswer } from '../../platformKit/session/index'

export function videoId(link: string): string {
  const url = new URL(link)
  if (url.protocol !== 'https:' || !['www.tiktok.com', 'tiktok.com'].includes(url.hostname)) throw Error('Use a full HTTPS TikTok video link')
  const id = url.pathname.match(/^\/@[^/]+\/(?:video|photo)\/(\d+)\/?$/)?.[1]
  if (!id) throw Error('Use a TikTok link containing /@creator/video/ID or /@creator/photo/ID')
  return id
}

export function fetchDetails(link: string, extract: (id: string) => PlatformAnswer) {
  const id = videoId(link)
  const answer = extract(id)
  const data = answer.data
  const detail = data && typeof data === 'object' && !Array.isArray(data) && 'id' in data && data.id === id
    ? data as Record<string, unknown>
    : undefined
  if (!answer.ok) return { ok: false as const, code: answer.code, status: typeof answer.status === 'number' ? answer.status : null, error: `${answer.code ?? 'extractionFailed'}: ${answer.detail ?? 'Video extraction failed'}`, stop: answer.code !== 'videoNotFound', data: detail }
  if (!detail) return { ok: false as const, code: 'videoDetailMissing', status: null, error: 'The scraper returned no matching video-detail object', stop: true, data: undefined }
  return { ok: true as const, data: detail }
}

export function saveExport(path: string, data: unknown): void {
  const target = resolve(path)
  mkdirSync(dirname(target), { recursive: true })
  const temporary = `${target}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 })
    renameSync(temporary, target)
  } finally { rmSync(temporary, { force: true }) }
}

export function lockExport(path: string): () => void {
  const target = resolve(path)
  mkdirSync(dirname(target), { recursive: true })
  const lock = join(realpathSync(dirname(target)), basename(target) + '.lock')
  try { mkdirSync(lock) }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw Error('Another scrape owns this output lock: ' + lock)
    throw error
  }
  return () => rmdirSync(lock)
}
