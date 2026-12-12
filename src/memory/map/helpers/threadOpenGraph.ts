import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { load } from 'cheerio'
import sharp from 'sharp'

export interface ThreadOpenGraph { title?: string; description?: string; image?: string }

function publicV4(address: string): boolean {
  const [a, b, c] = address.split('.').map(Number)
  return a > 0 && a < 224 && ![10, 127].includes(a) && !(a === 169 && b === 254) && !(a === 172 && b >= 16 && b <= 31) && !(a === 192 && [0, 168].includes(b)) && !(a === 192 && b === 88 && c === 99) && !(a === 100 && b >= 64 && b <= 127) && !(a === 198 && [18,19,51].includes(b)) && !(a === 203 && b === 0 && c === 113)
}

async function readPublic(url: URL, limit: number, kind: 'html' | 'image', signal: AbortSignal, redirects = 0): Promise<{ bytes: Buffer; type: string } | null> {
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || signal.aborted || redirects > 2) return null
  const { address } = await lookup(url.hostname, { family: 4 })
  if (!publicV4(address) || signal.aborted) return null
  return new Promise((resolve, reject) => {
    const outgoing = request(url, { agent: false, family: 4, signal, lookup: (_hostname, _options, cb) => cb(null, address, 4), headers: { accept: kind === 'html' ? 'text/html' : 'image/*', 'user-agent': 'LogLinkPreview/1.0' } }, (response) => {
      const status = response.statusCode ?? 0
      const location = response.headers.location
      if ([301, 302, 303, 307, 308].includes(status) && location) {
        response.destroy()
        try { void readPublic(new URL(location, url), limit, kind, signal, redirects + 1).then(resolve, reject) } catch { resolve(null) }
        return
      }
      const type = response.headers['content-type']?.split(';')[0]?.trim() ?? ''
      if (status !== 200 || !(kind === 'html' ? type === 'text/html' : /^image\/(png|jpeg|webp|gif)$/.test(type))) { response.destroy(); resolve(null); return }
      let size = 0
      const chunks: Buffer[] = []
      response.on('error', reject)
      response.on('data', (chunk: Buffer) => { size += chunk.length; if (size > limit) { response.destroy(); resolve(null) } else chunks.push(chunk) })
      response.on('end', () => resolve({ bytes: Buffer.concat(chunks), type }))
    })
    outgoing.on('error', reject)
    outgoing.end()
  })
}

export function parseOpenGraph(html: string): ThreadOpenGraph & { imageUrl?: string } {
  const $ = load(html)
  const field = (name: string, limit: number) => $(`meta[property="og:${name}"],meta[name="og:${name}"]`).first().attr('content')?.replace(/\s+/g, ' ').trim().slice(0, limit) || undefined
  return { title: field('title', 160), description: field('description', 300), imageUrl: field('image', 1024) }
}

const cache = new Map<string, { until: number; value: Promise<ThreadOpenGraph | null> }>()
export async function threadOpenGraph(href: string): Promise<ThreadOpenGraph | null> {
  const prior = cache.get(href)
  if (prior && prior.until > Date.now()) return prior.value
  const value = (async () => {
    const url = new URL(href)
    const signal = AbortSignal.timeout(2600)
    const page = await readPublic(url, 512 * 1024, 'html', signal)
    if (!page) return null
    const { title, description, imageUrl } = parseOpenGraph(page.bytes.toString('utf8'))
    const picture = imageUrl ? await readPublic(new URL(imageUrl, url), 768 * 1024, 'image', signal).catch(() => null) : null
    const thumbnail = picture ? await sharp(picture.bytes, { limitInputPixels: 8_000_000 }).resize({ width: 320, height: 200, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 62 }).toBuffer().catch(() => null) : null
    const image = thumbnail && thumbnail.length <= 20 * 1024 ? `data:image/jpeg;base64,${thumbnail.toString('base64')}` : undefined
    return title || description || image ? { title, description, image } : null
  })().catch(() => null)
  if (cache.size >= 128) { const first = cache.keys().next().value; if (first) cache.delete(first) }
  cache.set(href, { value, until: Date.now() + 300000 })
  return value
}
