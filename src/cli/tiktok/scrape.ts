import { readCurrentInspect } from '../../browser/inspect/index'
import { browserFor } from '../../browser/driver/index'
import { readFileSync } from 'node:fs'
import { fetchDetails, videoId, saveExport } from '../../tiktok/details/index'
import { runScrape } from '../../tiktok/details/machine'
import { tiktokSearchCommand } from './search'
import { findTiktokAccount, tiktokGate } from '../../tiktok/account/session/index'
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuseInput, refuseGated, refuseError } from '../runner/helpers/index'
import type { Command, CommandInput } from '../runner/types'
import { saveResearchEvidence } from '../../research/analysis/evidenceStore.ts'

export const TIKTOK_SCRAPE_USAGE = 'Usage: log tiktok scrape --account <name> (--query <text> --live | --url <link>) [--mode <mode>] [--limit <1-100>] [--pages <1-10>] [--output <file>] [--resume] [--evidence] [--json]\nExports details from the open browser or a video link. Modes: broad, profiles, competitor.'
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
  { name: 'evidence', kind: 'boolean', description: 'Keep the export private and return a research evidence reference' },
] }] }

export const tiktokScrapeCommand: Command = {
  name: 'scrape', platform: 'tiktok', longRunning: true, effect: 'read', input: TIKTOK_SCRAPE_INPUT, usage: TIKTOK_SCRAPE_USAGE,
  args: '--account <name> (--query <text> --live | --url <video>) [--mode <mode>] [--output <file.json>] [--resume] [--json]',
  summary: 'Export video JSON',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TIKTOK_SCRAPE_INPUT))
    if (!parsed.ok) return refuseInput('tiktok scrape', parsed.error, TIKTOK_SCRAPE_USAGE)
    const query = String(parsed.flags.query ?? '').trim()
    const link = String(parsed.flags.url ?? '').trim()
    const output = parsed.flags.output ? String(parsed.flags.output) : null
    const mode = String(parsed.flags.mode ?? 'broad')
    const evidence = Boolean(parsed.flags.evidence)
    if (evidence && (output || parsed.flags.resume)) return refuseInput('tiktok scrape', 'Research evidence uses workspace storage')
    if (parsed.flags.resume && !output) return refuseInput('tiktok scrape', '--resume requires --output')
    if (!['broad', 'profiles', 'competitor'].includes(mode)) return refuseInput('tiktok scrape', 'Choose broad, profiles or competitor')
    if (mode === 'profiles' && !query) return refuseInput('tiktok scrape', 'Profile discovery requires a keyword query')
    const limit = numberOf(parsed, 'limit') ?? 100
    const pages = numberOf(parsed, 'pages') ?? (mode === 'profiles' ? 1 : 10)
    if (limit > 100 || pages > 10) return refuseInput('tiktok scrape', 'Requested count exceeds the discovery limits', TIKTOK_SCRAPE_USAGE)
    if (Boolean(query) === Boolean(link) || parsed.positionals.length || parsed.flags.output === '' || !Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(pages) || pages < 1) return refuseInput('tiktok scrape', 'Invalid query, URL or collection bounds', TIKTOK_SCRAPE_USAGE)
    if (query && !parsed.flags.resume && !parsed.flags.live) return refuseInput('tiktok scrape', 'Query discovery requires --live')
    const save = (data: { videos: Record<string, unknown>[]; complete: boolean; stopped: string; failures?: { link: string; error: string; code?: string }[]; discoveredCount?: number; search?: { stopped?: string } | null }, code: number, stderr?: string) => {
      const saved = saveResearchEvidence({
        platform: 'tiktok', query: query || link, requestedLimit: query ? limit : 1,
        collectedAt: (context.now?.() ?? new Date()).toISOString(),
        collected: new Set(data.videos.map(video => video.id)).size, complete: data.complete, stopped: data.stopped,
        discovered: data.discoveredCount ?? data.videos.length,
        discoveryStopped: data.search?.stopped,
        failures: data.failures?.map(failure => ({ url: failure.link, code: failure.code ?? failure.error })),
      }, [{ query: query || null, requestedUrl: link || null, mode, ...data }])
      return { code, stdout: JSON.stringify(saved), stderr }
    }
    try {
      if (link) videoId(link)
      const account = await findTiktokAccount(context.accounts, String(parsed.flags.account))
      const gate = tiktokGate(account)
      if (!gate.ok) return refuseGated('tiktok scrape', gate, 'accountNotUsable')
      if (!context.directTiktok) return refuseInput('tiktok scrape', 'The TikTok detail engine is not wired in this context')
      const saved = parsed.flags.resume ? JSON.parse(readFileSync(output!, 'utf8')) : null
      const discoverySession = query && !parsed.flags.resume && browserFor(account).driver === 'camoufox'
        ? readCurrentInspect(undefined, account.accountName) : null
      return await runScrape({
        async discover() {
          let search: any = null
          let links = link ? [link] : []
          if (parsed.flags.resume) {
            if (saved?.discoveredCount > 100) return { refusal: refuseInput('tiktok scrape', 'This saved discovery exceeds the current limit; use a new output file for a bounded run') }
            if (!saved || saved.schemaVersion !== '1.0' || (saved.mode ?? 'broad') !== mode || saved.query !== (query || null) || saved.requestedUrl !== (link || null) || (saved.account && saved.account !== account.accountName) || !Array.isArray(saved.pending) || !Array.isArray(saved.failures) || !Array.isArray(saved.videos)) throw Error('Checkpoint does not match this account, mode or input')
            const capped = new Set(saved.failures.filter((f: { error: string }) => f.error?.startsWith('videoCommentLimitReached:')).map((f: { link: string }) => f.link))
            links = [...new Set<string>([...saved.failures.filter((f: {status: number | null}) => f.status !== 404).map((f: {link: string}) => f.link), ...saved.pending])].filter(url => !capped.has(url))
            links.forEach(videoId)
            search = saved.search
          } else if (query) {
            const args = ['--account', account.accountName, '--query', query, '--live', '--json']
            args.push('--limit', String(limit))
            args.push('--pages', String(pages))
            const result = await tiktokSearchCommand.run(context, args)
            if (result.code !== 0) {
              if (!evidence) return { refusal: result }
              const partial = result.stdout ? JSON.parse(result.stdout) : {}
              return { refusal: save({ videos: partial.videos ?? [], complete: false,
                stopped: partial.stopped ?? result.error ?? 'searchRefused' }, result.code, result.stderr) }
            }
            const { videos, ...metadata } = JSON.parse(result.stdout ?? '{}')
            search = metadata
            links = videos.slice(0, limit).map((video: { url: string }) => video.url)
          }
          return { links, search }
        },
        async extract({ links, search }) {
          const start = performance.now()
          const endpoints: Record<string, { requests: number; ms: number }> = saved?.timings?.endpoints ?? {}
          const timings = { endpoints, extractionMsThisRun: 0, engineMsThisRun: 0, checkpointMsThisRun: 0 }
          let engineMs = 0
          let checkpointMs = 0
          const collection = {
            timings,
            account: account.accountName, mode, requestsUsed: 0, schemaVersion: '1.0', query: query || null, queryType: query ? (query.startsWith('#') ? 'hashtag' : 'text') : 'video',
            requestedUrl: link || null, collectedAt: (context.now?.() ?? new Date()).toISOString(),
            source: { repository: 'https://github.com/omkarcloud/tiktok-scraper', revision: '127209e86ae663e2427baf171b8f92933fa12d02', engine: 'bundled', method: 'item/detail + parsers.video' },
            search, complete: false, extractionComplete: false, stopped: 'inProgress', discoveredCount: links.length,
            extractedCount: 0, videos: [] as Record<string, unknown>[],
            failures: [] as { link: string; error: string; status: number | null }[], pending: [...links],
          }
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
          if (links.length && discoverySession) {
            try {
              const reply = await context.sendInspect(discoverySession, 'stop', [], 10_000)
              context.err(reply?.stopped ? 'Discovery complete. Camoufox acknowledged shutdown; extracting saved links.' : 'Camoufox shutdown was not confirmed; continuing extraction.')
            } catch (error) {
              context.err(`Camoufox shutdown failed; continuing extraction: ${error instanceof Error ? error.message : String(error)}`)
            }
          }
          for (const [index, url] of links.entries()) {
            if (mode !== 'competitor' && index > 0 && index % 30 === 0) {
              context.err(`${account.accountName}: pausing 30 seconds before video ${index + 1}/${links.length}`)
              if (context.sleep) await context.sleep(30_000)
              else await new Promise(resolve => setTimeout(resolve, 30_000))
            }
            context.err(`${account.accountName}: extracting video ${index + 1}/${links.length} in ${mode} mode`)
            collection.failures = collection.failures.filter(f => f.link !== url)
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
                collection.failures.push({ link: url, error: result.error, status: result.status, ...(evidence ? { code: result.code } : {}) })
                if (result.stop) {
                  collection.stopped = result.code === 'governorBlocked' || result.code === 'tiktokBlocked' || result.code === 'videoCommentLimitReached'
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
          if (evidence) return save(collection, collection.extractionComplete ? 0 : 1)
          return { code: collection.extractionComplete ? 0 : 1, stdout: JSON.stringify(collection, null, 2) }
        },
      })
    } catch (error) { return refuseError('tiktok scrape', error) }
  },
}
