import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export function searchUrl(query: string): string {
  const url = new URL('https://www.tiktok.com/search/video')
  url.searchParams.set('q', query.trim())
  return url.href
}

export function videosOfSnapshot(snapshot: string) {
  const matches = [...snapshot.matchAll(/\/url: (https:\/\/www\.tiktok\.com\/@([^/\s]+)\/video\/(\d+))[^\n]*\n/g)]
  return matches.map((match, index) => {
    const block = snapshot.slice(match.index! + match[0].length, matches[index + 1]?.index ?? snapshot.length)
    const imageDescription = block.match(/img "(.*?)" \[ref=/)?.[1] ?? null
    const caption = imageDescription?.split(' created by ')[0] ?? null
    const displayedCount = block.match(/strong \[ref=[^\]]+\]: "?([\d.,]+[KMB]?)"?/)?.[1] ?? null
    return {
      id: match[3], url: match[1], authorHandle: decodeURIComponent(match[2]),
      caption, imageDescription, displayedCount,
      hashtags: [...new Set([
        ...[...block.matchAll(/\/url: \/tag\/([^\s]+)/g)].map(tag => decodeURIComponent(tag[1])),
        ...[...(caption ?? '').matchAll(/#([\p{L}\p{N}_]+)/gu)].map(tag => tag[1]),
      ])],
    }
  })
}

export function readSearchStep(folder: string, query?: string) {
  const snapshot = readFileSync(join(folder, 'snapshot.yml'), 'utf8')
  const har = JSON.parse(readFileSync(join(folder, 'network.har'), 'utf8'))
  const blocked = har.log.entries.some((entry: any) => {
    const host = new URL(entry.request.url).hostname
    return (host === 'tiktok.com' || host.endsWith('.tiktok.com')) && entry.response.status === 429
  })
  const checkpoint = /(?:heading|paragraph|button).*?(?:verify to continue|verify you are human|security verification|complete the puzzle)/i.test(snapshot)
  const confirmedIds = new Set<string>()
  let confirmed = false
  if (query && !blocked && !checkpoint) {
    for (const entry of har.log.entries) {
      const url = new URL(entry.request.url)
      if (url.origin !== 'https://www.tiktok.com' || !['/api/search/item/full/', '/api/search/general/full/'].includes(url.pathname) || url.searchParams.get('keyword') !== query) continue
      if (entry.response.status !== 200) throw new Error('TikTok video search failed: HTTP ' + entry.response.status)
      const { text, encoding } = entry.response.content
      const answer = JSON.parse(encoding === 'base64' ? Buffer.from(text, 'base64').toString('utf8') : text)
      const items = answer.item_list ?? answer.data?.flatMap((row: { item?: { id?: string } }) => row.item ? [row.item] : [])
      if (answer.status_code !== 0 || !Array.isArray(items)) throw new Error('TikTok video search response unconfirmed')
      confirmed = true
      for (const item of items) if (typeof item.id === 'string') confirmedIds.add(item.id)
    }
  }
  return { snapshot, confirmed, confirmedIds, videos: videosOfSnapshot(snapshot), blocked, checkpoint, empty: /No results found|Couldn't find any results/i.test(snapshot) }
}

export function matchingSearchLocation(folder: string, query: string): URL | null {
  const { log: { _location: url } } = JSON.parse(readFileSync(join(folder, 'network.har'), 'utf8'))
  if (typeof url !== 'string') return null
  const location = new URL(url)
  const queries = location.searchParams.getAll('q')
  if (location.origin !== 'https://www.tiktok.com' || !/^\/search(?:\/|$)/.test(location.pathname) || queries.length !== 1 || queries[0] !== query) return null
  return location
}

export function searchControl(snapshot: string) {
  const fields = [...snapshot.matchAll(/- (?:searchbox|(?:textbox|combobox) "[^"\n]*search[^"\n]*")[^\n]*?\[ref=([^\]]+)\]/gi)]
  const openers = [...snapshot.matchAll(/- (?:button|link) "Search(?: TikTok)?"[^\n]*?\[ref=([^\]]+)\]/gi)]
  return { field: fields.length === 1 ? fields[0][1] : undefined, opener: !fields.length && openers.length === 1 ? openers[0][1] : undefined }
}
