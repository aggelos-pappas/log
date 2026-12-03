import { fetchDetails, videoId, saveExport } from '../../tiktok/details/index'
import { runScrape } from '../../tiktok/details/machine'
import { tiktokSearchCommand } from './search'
import { findTiktokAccount, tiktokGate } from '../../tiktok/account/session/index'
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuseInput, refuseGated, refuseError } from '../runner/helpers/index'
import type { Command, CommandInput } from '../runner/types'

export const TIKTOK_SCRAPE_USAGE = 'Usage: log tiktok scrape --account <name> (--query <text> --live | --url <video>)\nOptions: --limit <1-100>, --pages <1-10>, --output <file>, --json. Exports video JSON and checkpoints progress.'
export const TIKTOK_SCRAPE_INPUT: CommandInput = { forms: [{ words: [], positionals: [], liveEffect: 'write', summary: 'Export TikTok video details', flags: [
  { name: 'live', kind: 'boolean', live: true, description: 'Authorize browser input' },
  { name: 'account', kind: 'string', required: true, description: 'Saved TikTok account' },
  { name: 'query', kind: 'string', liveOnly: true, description: 'Text or hashtag' },
  { name: 'url', kind: 'string', description: 'TikTok video or photo URL' },
  { name: 'limit', kind: 'integer', min: 1, max: 100, description: 'Video limit (default 20)' },
  { name: 'pages', kind: 'integer', min: 1, max: 10, description: 'Search batches (default 1)' },
  { name: 'output', kind: 'string', description: 'JSON export path' }, JSON_FLAG,
] }] }

export const tiktokScrapeCommand: Command = {
  name: 'scrape', platform: 'tiktok', effect: 'read', input: TIKTOK_SCRAPE_INPUT, usage: TIKTOK_SCRAPE_USAGE,
  args: '--account <name> (--query <text> | --url <video>) [--output <file.json>] [--live] [--json]',
  summary: 'Export video JSON from search or one link',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TIKTOK_SCRAPE_INPUT))
    if (!parsed.ok) return refuseInput('tiktok scrape', parsed.error, TIKTOK_SCRAPE_USAGE)
    const query = String(parsed.flags.query ?? '').trim()
    const link = String(parsed.flags.url ?? '').trim()
    const output = parsed.flags.output ? String(parsed.flags.output) : null
    const limit = numberOf(parsed, 'limit') ?? 20
    const pages = numberOf(parsed, 'pages') ?? 1
    if (Boolean(query) === Boolean(link) || parsed.positionals.length || parsed.flags.output === '' || !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(pages) || pages < 1 || pages > 10) return refuseInput('tiktok scrape', 'Invalid query, URL or collection bounds', TIKTOK_SCRAPE_USAGE)
    if (query && !parsed.flags.live) return refuseInput('tiktok scrape', 'Query discovery requires --live')
    try {
      if (link) videoId(link)
      const account = await findTiktokAccount(context.accounts, String(parsed.flags.account))
      const gate = tiktokGate(account)
      if (!gate.ok) return refuseGated('tiktok scrape', gate, 'accountNotUsable')
      if (!context.directTiktok) return refuseInput('tiktok scrape', 'The TikTok detail engine is not wired in this context')
      return await runScrape({
        async discover() {
          if (link) return { links: [link], search: null }
          const args = ['--account', account.accountName, '--query', query, '--live', '--json']
          for (const flag of ['limit', 'pages']) if (parsed.flags[flag] !== undefined) args.push(`--${flag}`, String(parsed.flags[flag]))
          const result = await tiktokSearchCommand.run(context, args)
          if (result.code !== 0) return { refusal: result }
          const { videos, ...metadata } = JSON.parse(result.stdout ?? '{}')
          return { search: metadata, links: videos.map((video: { url: string }) => video.url) }
        },
        extract({ links, search }) {
          const collection = {
            schemaVersion: '1.0', query: query || null, queryType: query ? (query.startsWith('#') ? 'hashtag' : 'text') : 'video',
            requestedUrl: link || null, collectedAt: (context.now?.() ?? new Date()).toISOString(),
            source: { repository: 'https://github.com/omkarcloud/tiktok-scraper', revision: '127209e86ae663e2427baf171b8f92933fa12d02', engine: 'bundled', method: 'item/detail + parsers.video' },
            search, complete: false, extractionComplete: false, stopped: 'inProgress', discoveredCount: links.length,
            extractedCount: 0, videos: [] as Record<string, unknown>[],
            failures: [] as { link: string; error: string; status: number | null }[], pending: [...links],
          }
          const persist = () => { if (output) saveExport(output, collection) }
          persist()
          for (const url of links) {
            context.err(`${account.accountName}: extracting video ${links.indexOf(url) + 1}/${links.length} through Log’s bundled scraper`)
            let stop = false
            try {
              const result = fetchDetails(url, (id) => context.directTiktok!(account, { action: 'details', videoId: id }).answer)
              if (result.ok) collection.videos.push(result.data)
              else {
                collection.failures.push({ link: url, error: result.error, status: result.status })
                stop = result.stop
              }
            } catch (error) {
              collection.failures.push({ link: url, error: error instanceof Error ? error.message : String(error), status: null })
              stop = true
            }
            collection.pending.shift()
            collection.extractedCount = collection.videos.length
            persist()
            if (stop) { collection.stopped = 'engineRefusalOrFailure'; break }
          }
          if (collection.stopped === 'inProgress') collection.stopped = collection.failures.length ? 'completedWithFailures' : 'completed'
          collection.extractionComplete = !collection.failures.length && !collection.pending.length
          collection.complete = collection.extractionComplete && (link ? true : Boolean(search?.complete))
          persist()
          return { code: collection.failures.length ? 1 : 0, stdout: JSON.stringify(collection, null, 2) }
        },
      })
    } catch (error) { return refuseError('tiktok scrape', error) }
  },
}
