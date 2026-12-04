import { readFileSync } from 'node:fs'
import { fetchDetails, lockExport, videoId, saveExport } from '../../tiktok/details/index'
import { runScrape } from '../../tiktok/details/machine'
import { tiktokSearchCommand } from './search'
import { findTiktokAccount, tiktokGate } from '../../tiktok/account/session/index'
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuseInput, refuseGated, refuseError } from '../runner/helpers/index'
import type { Command, CommandInput } from '../runner/types'

export const TIKTOK_SCRAPE_USAGE = 'Usage: log tiktok scrape --account <name> (--query <text> --live | --url <link>) [--mode <mode>] [--limit <1-100>] [--pages <1-10>] [--output <file>] [--resume] [--json]\nExports details from the open browser or a video link. Modes: broad, profiles, competitor.'
export const TIKTOK_SCRAPE_INPUT: CommandInput = { forms: [{ words: [], positionals: [], liveEffect: 'write', summary: 'Export TikTok video details', flags: [
  { name: 'live', kind: 'boolean', live: true, description: 'Authorize browser input' },
  { name: 'account', kind: 'string', required: true, description: 'Saved account' },
  { name: 'query', kind: 'string', description: 'Text or hashtag' },
  { name: 'url', kind: 'string', description: 'Video or photo URL' },
  { name: 'mode', kind: 'string', description: 'broad, profiles, or competitor' },
  { name: 'limit', kind: 'integer', description: 'Seed video limit' },
  { name: 'pages', kind: 'integer', description: 'Search batches' },
  { name: 'output', kind: 'string', description: 'JSON output path' },
  { name: 'resume', kind: 'boolean', description: 'Resume saved links' }, JSON_FLAG,
] }] }

export const tiktokScrapeCommand: Command = {
  name: 'scrape', platform: 'tiktok', effect: 'read', input: TIKTOK_SCRAPE_INPUT, usage: TIKTOK_SCRAPE_USAGE,
  args: '--account <name> (--query <text> --live | --url <video>) [--mode <mode>] [--output <file.json>] [--resume] [--json]',
  summary: 'Export video JSON',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TIKTOK_SCRAPE_INPUT))
    if (!parsed.ok) return refuseInput('tiktok scrape', parsed.error, TIKTOK_SCRAPE_USAGE)
    const query = String(parsed.flags.query ?? '').trim()
    const link = String(parsed.flags.url ?? '').trim()
    const output = parsed.flags.output ? String(parsed.flags.output) : null
    const requestedMode = String(parsed.flags.mode ?? 'detail')
    if (parsed.flags.resume && !output) return refuseInput('tiktok scrape', '--resume requires --output')
    if (parsed.flags.mode !== undefined && !['broad', 'profiles', 'competitor'].includes(requestedMode)) return refuseInput('tiktok scrape', 'Choose broad, profiles or competitor')
    if (requestedMode === 'profiles' && !query) return refuseInput('tiktok scrape', 'Profile discovery requires a keyword query')
    const limit = numberOf(parsed, 'limit') ?? 100
    const pages = numberOf(parsed, 'pages') ?? (requestedMode === 'profiles' ? 1 : 10)
    if (limit > 100 || pages > 10) return refuseInput('tiktok scrape', 'Requested count exceeds the discovery limits', TIKTOK_SCRAPE_USAGE)
    if (Boolean(query) === Boolean(link) || parsed.positionals.length || parsed.flags.output === '' || !Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(pages) || pages < 1) return refuseInput('tiktok scrape', 'Invalid query, URL or collection bounds', TIKTOK_SCRAPE_USAGE)
    if (query && !parsed.flags.resume && !parsed.flags.live) return refuseInput('tiktok scrape', 'Query discovery requires --live')
    let unlock: (() => void) | undefined
    try {
      if (link) videoId(link)
      const account = await findTiktokAccount(context.accounts, String(parsed.flags.account))
      const gate = tiktokGate(account)
      if (!gate.ok) return refuseGated('tiktok scrape', gate, 'accountNotUsable')
      if (!context.directTiktok) return refuseInput('tiktok scrape', 'The TikTok detail engine is not wired in this context')
      if (output) unlock = lockExport(output)
      const saved = parsed.flags.resume ? JSON.parse(readFileSync(output!, 'utf8')) : null
      const mode = saved?.mode === 'broad' && query && parsed.flags.mode === undefined ? 'broad' : requestedMode
      const newCollection = (links: string[], search: { complete?: boolean } | null) => ({
        timings: { endpoints: {} as Record<string, { requests: number; ms: number }>, extractionMsThisRun: 0, engineMsThisRun: 0, checkpointMsThisRun: 0 },
        account: account.accountName, mode, requestsUsed: 0, schemaVersion: '1.0', query: query || null, queryType: query ? (query.startsWith('#') ? 'hashtag' : 'text') : 'video',
        requestedUrl: link || null, collectedAt: (context.now?.() ?? new Date()).toISOString(),
        source: { repository: 'https://github.com/omkarcloud/tiktok-scraper', revision: '127209e86ae663e2427baf171b8f92933fa12d02', engine: 'bundled', method: 'item/detail + parsers.video' },
        search, complete: false, extractionComplete: false, stopped: 'inProgress', discoveredCount: links.length,
        extractedCount: 0, videos: [] as Record<string, unknown>[],
        failures: [] as { link: string; error: string; status: number | null }[], pending: [...links],
      })
      return await runScrape({
        async discover() {
          let search: any = null
          let links = link ? [link] : []
          if (parsed.flags.resume) {
            if (!saved || saved.schemaVersion !== '1.0' || saved.mode !== mode || saved.query !== (query || null) || saved.requestedUrl !== (link || null) || saved.account !== account.accountName || !Array.isArray(saved.pending) || !Array.isArray(saved.failures) || !Array.isArray(saved.videos)) throw Error('Checkpoint does not match this account, mode or input')
            const count = saved.discoveredCount
            const bound = link ? 1 : 100
            if (!Number.isSafeInteger(count) || count < 0 || count > bound) throw Error('Invalid checkpoint discovery count')
            const failed = saved.failures as { link: string; error?: string; status: number | null }[]
            const checkpointIds = new Set<string>([...failed.map(f => videoId(f.link)), ...saved.pending.map(videoId), ...saved.videos.map((video: { id: string }) => String(video.id))])
            if (checkpointIds.size > count || (link && [...checkpointIds].some(id => id !== videoId(link)))) throw Error('Checkpoint videos exceed the original discovery scope')
            const skipped = new Set(failed.filter(f => f.status === 404 || /^videoComment(?:Request)?LimitReached:/.test(f.error ?? '')).map(f => videoId(f.link)))
            const queued = new Map<string, string>()
            for (const url of [...failed.map(f => f.link), ...saved.pending] as string[]) {
              const id = videoId(url)
              if (!skipped.has(id) && !queued.has(id)) queued.set(id, url)
            }
            links = [...queued.values()]
            search = saved.search
          } else if (query) {
            const args = ['--account', account.accountName, '--query', query, '--live', '--json']
            args.push('--limit', String(limit))
            args.push('--pages', String(pages))
            const result = await tiktokSearchCommand.run(context, args)
            if (result.code !== 0 && !output) return { refusal: result }
            let discovery
            try { discovery = JSON.parse(result.stdout ?? 'null') }
            catch (error) {
              if (result.code !== 0) return { refusal: result }
              throw error
            }
            if (result.code !== 0 && (!Array.isArray(discovery?.videos) || !discovery.videos.length)) return { refusal: result }
            const { videos, ...metadata } = discovery
            search = metadata
            links = videos.slice(0, limit).map((video: { url: string }) => video.url)
            if (result.code !== 0) {
              saveExport(output!, { ...newCollection(links, search), stopped: 'discoveryRefused' })
              return { refusal: result }
            }
          }
          return { links, search }
        },
        async extract({ links, search }) {
          const start = performance.now()
          const collection = newCollection(links, search)
          const { timings } = collection
          timings.endpoints = saved?.timings?.endpoints ?? timings.endpoints
          const { endpoints } = timings
          let engineMs = 0
          let checkpointMs = 0
          if (saved) Object.assign(collection, saved, { timings, account: account.accountName, pending: [...links], stopped: 'inProgress', complete: false, extractionComplete: false })
          const persist = () => {
            timings.extractionMsThisRun = Math.round(performance.now() - start)
            timings.engineMsThisRun = Math.round(engineMs)
            timings.checkpointMsThisRun = Math.round(checkpointMs)
            if (output) {
              const began = performance.now()
              saveExport(output, collection)
              checkpointMs += performance.now() - began
            }
          }
          const knownCreators = new Set<string>()
          const retryIds = new Set(collection.failures.map(f => videoId(f.link)))
          for (const v of collection.videos) {
            const creator = (v.author as { sec_uid?: string } | undefined)?.sec_uid
            if (creator && v.recentVideos && !retryIds.has(String(v.id))) knownCreators.add(creator)
          }
          persist()
          for (const [index, url] of links.entries()) {
            if (mode !== 'competitor' && index > 0 && index % 30 === 0) {
              context.err(`${account.accountName}: pausing 30 seconds before video ${index + 1}/${links.length}`)
              if (context.sleep) await context.sleep(30_000)
              else await new Promise(resolve => setTimeout(resolve, 30_000))
            }
            context.err(`${account.accountName}: extracting video ${index + 1}/${links.length} in ${mode} mode`)
            collection.failures = collection.failures.filter(f => videoId(f.link) !== videoId(url))
            try {
              const result = fetchDetails(url, (id) => {
                const began = performance.now()
                let answer
                try {
                  answer = context.directTiktok!(account, { action: 'details', videoId: id, mode, knownCreators: [...knownCreators] }).answer
                } finally { engineMs += performance.now() - began }
                for (const [path, metric] of Object.entries((answer.timings ?? {}) as typeof endpoints)) {
                  const total = endpoints[path] ??= { requests: 0, ms: 0 }
                  total.requests += metric.requests
                  total.ms += metric.ms
                }
                collection.requestsUsed += Number(answer.requestsUsed ?? 0)
                return answer
              })
              if (mode === 'profiles' && result.ok && result.data?.recentVideos) {
                knownCreators.add((result.data.author as { sec_uid: string }).sec_uid)
              }
              if (result.data) {
                const previous = saved ? collection.videos.findIndex(v => v.id === result.data?.id) : -1
                if (previous >= 0) collection.videos[previous] = result.data
                else collection.videos.push(result.data)
              }
              if (result.ok) collection.extractedCount += 1
              else {
                collection.failures.push({ link: url, error: result.error, status: result.status })
                if (result.stop) {
                  collection.stopped = result.code === 'governorBlocked' || result.code === 'tiktokBlocked' || result.code === 'videoCommentLimitReached' || result.code === 'videoCommentRequestLimitReached'
                    ? result.code : 'engineRefusalOrFailure'
                  context.err(`TikTok extraction stopped: ${result.error}`)
                }
              }
            } catch (error) {
              collection.failures.push({ link: url, error: error instanceof Error ? error.message : String(error), status: null })
              collection.stopped = 'engineRefusalOrFailure'
            }
            if (collection.stopped === 'inProgress') collection.pending.shift()
            persist()
            if (collection.stopped !== 'inProgress') break
          }
          if (collection.stopped === 'inProgress') collection.stopped = collection.failures.length ? 'completedWithFailures' : 'completed'
          collection.extractionComplete = !collection.failures.length && !collection.pending.length
          collection.complete = collection.extractionComplete && (link ? true : Boolean(search?.complete))
          persist()
          return { code: collection.extractionComplete ? 0 : 1, stdout: JSON.stringify(collection, null, 2) }
        },
      })
    } catch (error) { return refuseError('tiktok scrape', error) }
    finally { unlock?.() }
  },
}
