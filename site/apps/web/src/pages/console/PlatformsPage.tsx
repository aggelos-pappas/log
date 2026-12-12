import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Spinner } from '@listeningkit/ui'
import { useErrorToast } from '@/lib/useErrorToast'
import { ConsoleLayout, SectionHeading } from './ConsoleLayout'
import { EventLogo } from './EventLogo'
import { PillRow } from './PillRow'
import { targetKey } from './consoleClient'
import { loadConsolePlatforms, needsText, platformPath, type PlatformRow } from './platformsData'
import { useConsoleTarget } from './useConsoleTarget'

export function Chip({ children, tone = 'slate' }: { children: string; tone?: 'slate' | 'blue' | 'amber' }) {
  const tones = { slate: 'border-slate-200 bg-slate-50 text-slate-700', blue: 'border-blue-200 bg-blue-50 text-blue-700', amber: 'border-amber-200 bg-amber-50 text-amber-700' }
  return <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

export function AccountsCell({ row }: { row: PlatformRow }) {
  if (!row.accounts) return <span className="whitespace-nowrap text-slate-400">No account</span>
  return <span className="whitespace-nowrap tabular-nums">{row.signedIn} of {row.accounts} signed in</span>
}

export function NextStep({ row }: { row: PlatformRow }) {
  if (!row.accounts) return <Link to="/console/connections" data-platform-next={row.platform} className="whitespace-nowrap font-semibold text-[#1B6FD6] hover:underline">Add an account</Link>
  if (row.signedIn < row.accounts) return <Link to="/console/connections" data-platform-next={row.platform} className="whitespace-nowrap font-semibold text-[#1B6FD6] hover:underline">Sign in</Link>
  return null
}

export function Legend() {
  return <dl className="grid gap-x-6 gap-y-1.5 text-sm text-slate-600 sm:grid-cols-[auto_1fr]" data-platforms-legend>
    <dt className="font-semibold text-slate-800">Account actions</dt><dd>Need a signed-in account. log runs them as that account.</dd>
    <dt className="font-semibold text-slate-800">Cookies needed</dt><dd>The parts of a sign-in log keeps for each account, so it stays signed in.</dd>
    <dt className="font-semibold text-slate-800">Public reads</dt><dd>Need no account. Each read is paid from your treg balance.</dd>
  </dl>
}

export function PlatformsPage() {
  const navigate = useNavigate()
  const { target } = useConsoleTarget()
  const query = useQuery({ queryKey: ['consolePlatforms', targetKey(target), null], queryFn: ({ signal }) => loadConsolePlatforms(target!, null, signal), enabled: Boolean(target), retry: false, refetchOnWindowFocus: false })
  useErrorToast(query.isError, query.error, 'Could not load what log can do on each platform.')
  const rows = query.data?.platforms ?? []
  return <ConsoleLayout title="Platforms" subtitle="What log can do and read on each platform, and what each needs.">
    {query.isError ? <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600"><button type="button" onClick={() => query.refetch()} className="font-semibold underline">Try again</button></div> : null}
    <SectionHeading title="Platforms" count={rows.length} />
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-busy={query.isLoading}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] table-fixed text-left text-sm">
          <caption className="sr-only">Platforms, with their account actions and public reads</caption>
          <thead className="whitespace-nowrap border-y border-slate-200 bg-slate-50 text-slate-500"><tr>
            <th scope="col" className="w-[16%] px-5 py-3 font-medium">Platform</th>
            <th scope="col" className="w-[13%] px-4 py-3 font-medium">Accounts</th>
            <th scope="col" className="w-[14%] px-4 py-3 font-medium">Account actions</th>
            <th scope="col" className="w-[15%] px-4 py-3 font-medium">Cookies needed</th>
            <th scope="col" className="w-[10%] px-4 py-3 font-medium">Public reads</th>
            <th scope="col" className="w-[20%] px-4 py-3 font-medium">Things you can read</th>
            <th scope="col" className="w-[12%] px-5 py-3 text-right font-medium">Next step</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.platform} data-platform-row={row.platform} onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) navigate(platformPath(row.platform)) }} className="cursor-pointer transition-colors hover:bg-slate-50/60">
            <th scope="row" className="px-5 py-4 font-normal"><Link to={platformPath(row.platform)} data-platform-link={row.platform} className="flex min-w-0 max-w-full items-center gap-3 rounded text-left font-semibold text-slate-900 outline-none hover:text-[#1B6FD6] focus-visible:ring-2 focus-visible:ring-blue-400"><span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center text-slate-700"><EventLogo platform={row.platform} /></span><span className="truncate">{row.label}</span></Link></th>
            <td className="px-4 py-4 text-slate-700"><AccountsCell row={row} /></td>
            <td className="whitespace-nowrap px-4 py-4 tabular-nums text-slate-700">{row.actions} <span className="text-slate-500">({row.writes} change)</span></td>
            <td className="px-4 py-4"><PillRow id={`cookies-${row.platform}`} label={`Cookies ${row.label} needs`} items={needsText(row.session)} render={(cookie) => <Chip>{cookie}</Chip>} /></td>
            <td className="whitespace-nowrap px-4 py-4 tabular-nums text-slate-700">{row.reads || '—'}</td>
            <td className="px-4 py-4"><PillRow id={`things-${row.platform}`} label={`Things you can read on ${row.label}`} items={row.things} render={(thing) => <Chip tone="blue">{thing}</Chip>} /></td>
            <td className="px-5 py-4 text-right"><NextStep row={row} /></td>
          </tr>)}</tbody>
        </table>
        {!rows.length ? query.isLoading ? <Spinner className="min-h-0 py-10" label="Reading the platforms" /> : <p role="status" className="p-10 text-center text-sm text-slate-600">{!target ? 'Platforms show while your workspace is connected.' : 'No platforms to show.'}</p> : null}
      </div>
      {query.data ? <div className="space-y-3 border-t border-slate-200 px-5 py-4"><Legend /><p className="text-sm text-slate-500">Open a platform to see its full schema: every action and read.</p></div> : null}
    </div>
  </ConsoleLayout>
}
