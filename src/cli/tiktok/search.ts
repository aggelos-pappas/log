import { runSearch } from '../../tiktok/search/machine'
import { replCommand } from '../inspect/index'
import { readCurrentInspect } from '../../browser/inspect/index'
import { findTiktokAccount, tiktokGate } from '../../tiktok/account/session/index'
import { matchingSearchLocation, readSearchStep, searchControl, searchUrl } from '../../tiktok/search/index'
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuseInput, refuseGated, refuseError } from '../runner/helpers/index'
import type { Command, CommandInput } from '../runner/types'

export const TIKTOK_SEARCH_USAGE = 'Usage: log tiktok search --account <name> --query <text> [--limit <n>] [--pages <n>] [--live] [--json]\nVerify video cards against the search response.'
export const TIKTOK_SEARCH_INPUT: CommandInput = { forms: [{ words: [], liveEffect: 'write', positionals: [], summary: 'Find videos', flags: [
  { name: 'live', kind: 'boolean', live: true, description: 'Authorize browser input for query discovery' },
  { name: 'account', kind: 'string', required: true, description: 'The saved TikTok account name' },
  { name: 'query', kind: 'string', required: true, description: 'Search text or a hashtag including its leading #' },
  { name: 'limit', kind: 'integer', description: 'Maximum videos returned, default 20, at most 100' },
  { name: 'pages', kind: 'integer', description: 'Maximum browser batches, default 1, at most 10' }, JSON_FLAG,
] }] }

export const tiktokSearchCommand: Command = {
  platform: 'tiktok', name: 'search', longRunning: true, effect: 'read', input: TIKTOK_SEARCH_INPUT,
  usage: TIKTOK_SEARCH_USAGE, args: '--account <name> --query <text> [--limit <n>] [--pages <n>] [--live] [--json]',
  summary: 'Preview a query or submit it live to find videos',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TIKTOK_SEARCH_INPUT))
    if (!parsed.ok) return refuseInput('tiktok search', parsed.error, TIKTOK_SEARCH_USAGE)
    const query = String(parsed.flags.query ?? '').trim()
    const limit = numberOf(parsed, 'limit') ?? 20
    const pages = numberOf(parsed, 'pages') ?? 1
    if (!query || query === '#' || parsed.positionals.length || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(pages) || pages < 1 || pages > 10) return refuseInput('tiktok search', 'Invalid query, URL or collection bounds', TIKTOK_SEARCH_USAGE)
    if (!parsed.flags.live) return { code: 0, stdout: JSON.stringify({ preview: true, query, limit, pages, searchUrl: searchUrl(query) }) }
    return runSearch(async () => {
      try {
        const account = await findTiktokAccount(context.accounts, String(parsed.flags.account))
        const gate = tiktokGate(account)
        if (!gate.ok) return refuseGated('tiktok search', gate, 'accountNotUsable')
        if (!readCurrentInspect(undefined, account.accountName)) return refuseInput('tiktok search', `Open this account first: log inspect start --account ${account.accountName} --url https://www.tiktok.com/ --detach`)
        const videos = new Map<string, ReturnType<typeof readSearchStep>['videos'][number]>()
        let stopped = 'pageLimit'
        const confirmedIds = new Set<string>()
        let batches = 0
        let confirmedUrl = searchUrl(query)
        let action = ['goto', 'https://www.tiktok.com/']
        while (batches < pages) {
          if (context.cancelled?.()) return refuseInput('tiktok search', 'Search cancelled')
          context.err(`${account.accountName}: TikTok search ${action[0]}`)
          const result = await replCommand.run(context, [...action, '--live', '--account', account.accountName, '--timeout', '180', '--json'])
          if (result.code !== 0) {
            if (!videos.size) return result
            stopped = 'browserError'
            break
          }
          const step = JSON.parse(result.stdout ?? '{}')
          if (!step.folder) return refuseInput('tiktok search', 'Log did not return a recorded search step')
          const found = readSearchStep(step.folder, query)
          if (found.blocked || found.checkpoint) { stopped = found.blocked ? 'rateLimited' : 'checkpoint'; break }
          if (new URL(step.url).pathname.startsWith('/login')) { stopped = 'loggedOut'; break }
          if (new URL(step.url).origin !== 'https://www.tiktok.com') return refuseInput('tiktok search', 'Unexpected search origin')
          if (action[0] === 'goto') {
            action = ['snapshot']
            continue
          }
          if (action[0] === 'snapshot' || action[0] === 'click') {
            const { field, opener } = searchControl(found.snapshot)
            if (field) action = ['submitSearch', field, query]
            else if (opener && action[0] === 'snapshot') action = ['click', opener]
            else return refuseInput('tiktok search', 'TikTok search field unavailable or ambiguous')
            continue
          }
          const url = matchingSearchLocation(step.folder, query)
          if (!url || !['/search', '/search/video'].includes(url.pathname)) return refuseInput('tiktok search', 'TikTok did not confirm the requested video search')
          confirmedUrl = url.href
          if (!batches && !found.confirmed) return refuseInput('tiktok search', 'TikTok video search response unavailable')
          for (const id of found.confirmedIds) confirmedIds.add(id)
          batches++
          context.err(`${account.accountName}: TikTok search ${JSON.stringify(query)}, browser batch ${batches}/${pages}`)
          action = ['scroll', '3', '600']
          for (const video of found.videos) if (confirmedIds.has(video.id) && !videos.has(video.id)) videos.set(video.id, video)
          if (videos.size >= limit) { stopped = 'resultLimit'; break }
          if (found.empty) { stopped = 'noResults'; break }
        }
        const items = [...videos.values()].slice(0, limit)
        if (!items.length && stopped === 'pageLimit') stopped = 'unrecognizedResults'
        const ok = !['rateLimited', 'checkpoint', 'loggedOut', 'unrecognizedResults', 'browserError'].includes(stopped)
        const answer = { ok, platform: 'tiktok', account: account.accountName, query, queryType: query.startsWith('#') ? 'hashtag' : 'text', searchUrl: confirmedUrl, collectedAt: (context.now?.() ?? new Date()).toISOString(), batches, complete: false, stopped, count: items.length, videos: items }
        return { code: ok ? 0 : 1, stdout: parsed.flags.json ? JSON.stringify(answer, null, 2) : items.map(video => video.url).join('\n'), ...(!ok ? { stderr: `TikTok search stopped: ${stopped}` } : {}) }
      } catch (error) { return refuseError('tiktok search', error) }
    })
  },
}
