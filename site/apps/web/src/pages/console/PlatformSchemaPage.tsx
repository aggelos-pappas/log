import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Spinner } from '@listeningkit/ui'
import { useErrorToast } from '@/lib/useErrorToast'
import { ConsoleLayout, SectionHeading } from './ConsoleLayout'
import { targetKey } from './consoleClient'
import { effectText } from './eventsData'
import { AccountsCell, Chip, Legend, NextStep } from './PlatformsPage'
import { loadConsolePlatforms, needsText, type PlatformDetail, type PlatformRow } from './platformsData'
import { useConsoleTarget } from './useConsoleTarget'

const head = 'whitespace-nowrap border-y border-slate-200 bg-slate-50 text-slate-500'

function Summary({ row, detail }: { row: PlatformRow; detail: PlatformDetail }) {
  const items = [
    ['Accounts', <AccountsCell key="accounts" row={row} />],
    ['Account actions', <span key="actions" className="tabular-nums">{row.actions} <span className="text-slate-500">({row.writes} change)</span></span>],
    ['Public reads', <span key="reads" className="tabular-nums">{row.reads || '—'}</span>],
    ['Cookies needed', <span key="cookies" className="break-words">{needsText(detail.session).join(', ') || '—'}</span>],
  ] as const
  return <dl className="grid grid-cols-2 divide-slate-100 rounded-2xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x">
    {items.map(([label, value]) => <div key={label} className="min-w-0 px-5 py-4"><dt className="text-sm text-slate-500">{label}</dt><dd className="mt-1 text-base font-semibold text-slate-900">{value}</dd></div>)}
  </dl>
}

function Actions({ detail }: { detail: PlatformDetail }) {
  return <section className="mt-8" data-schema-actions={detail.platform}>
    <SectionHeading title="Account actions" count={detail.actions.length} />
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="overflow-x-auto">
      <table className="w-full min-w-[760px] table-fixed text-left text-sm">
        <caption className="sr-only">{detail.label} account actions</caption>
        <thead className={head}><tr><th scope="col" className="w-[30%] px-5 py-3 font-medium">Action</th><th scope="col" className="w-[12%] px-4 py-3 font-medium">Effect</th><th scope="col" className="w-[30%] px-4 py-3 font-medium">What it does</th><th scope="col" className="w-[28%] px-5 py-3 font-medium">Same job as the public read</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{detail.actions.map((action) => <tr key={action.tool} className="hover:bg-slate-50/60">
          <th scope="row" className="truncate px-5 py-3 font-normal"><code className="font-semibold text-slate-900">{action.tool}</code></th>
          <td className="px-4 py-3"><Chip tone={action.effect === 'read' ? 'slate' : 'amber'}>{action.effect}</Chip></td>
          <td className="truncate px-4 py-3 text-slate-700">{effectText(action.effect)}</td>
          <td className="truncate px-5 py-3 text-slate-600" title={action.fills ?? undefined}>{action.fills ? <code>{action.fills}</code> : '—'}</td>
        </tr>)}</tbody>
      </table>
    </div></div>
  </section>
}

function Reads({ detail }: { detail: PlatformDetail }) {
  return <section className="mt-8" data-schema-reads={detail.platform}>
    <SectionHeading title="Public reads" count={detail.reads.length} />
    {detail.reads.length ? <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="overflow-x-auto">
      <table className="w-full min-w-[900px] table-fixed text-left text-sm">
        <caption className="sr-only">{detail.label} public reads</caption>
        <thead className={head}><tr><th scope="col" className="w-[30%] px-5 py-3 font-medium">Read</th><th scope="col" className="w-[12%] px-4 py-3 font-medium">Thing</th><th scope="col" className="w-[20%] px-4 py-3 font-medium">Asked by</th><th scope="col" className="w-[38%] px-5 py-3 font-medium">Gives back</th></tr></thead>
        <tbody className="divide-y divide-slate-100">{detail.reads.map((read) => {
          const asked = read.identity.map((way) => way.join(' + ')).join(' or ')
          const fields = read.fields.map((field) => `${field.name}${field.required ? '' : '?'}`).join(', ')
          return <tr key={read.capability} className="hover:bg-slate-50/60">
            <th scope="row" className="truncate px-5 py-3 font-normal" title={read.capability}><code className="font-semibold text-slate-900">{read.capability}</code></th>
            <td className="px-4 py-3">{read.thing ? <Chip tone="blue">{read.thing}</Chip> : <span className="text-slate-400">—</span>}</td>
            <td className="truncate px-4 py-3 text-slate-700" title={asked || undefined}>{asked || '—'}</td>
            <td className="truncate px-5 py-3 text-slate-600" title={fields || undefined}>{fields || <span className="text-slate-400">No fixed shape yet</span>}</td>
          </tr>
        })}</tbody>
      </table>
    </div></div> : <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">treg has nothing for this platform, so log's own tools are the only source.</p>}
  </section>
}

export function PlatformSchemaPage() {
  const { platform = '' } = useParams()
  const { target } = useConsoleTarget()
  const query = useQuery({ queryKey: ['consolePlatforms', targetKey(target), platform], queryFn: ({ signal }) => loadConsolePlatforms(target!, platform, signal), enabled: Boolean(target && platform), retry: false, refetchOnWindowFocus: false })
  useErrorToast(query.isError, query.error, 'Could not load this platform\'s schema.')
  const detail = query.data?.detail ?? null
  const row = query.data?.platforms.find((item) => item.platform === detail?.platform) ?? null
  const label = detail?.label ?? row?.label ?? 'Platform'
  return <ConsoleLayout title={label} subtitle="Everything log can do and read here, from the platform's schema.">
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <Link to="/console/platforms" className="text-sm font-semibold text-[#1B6FD6] hover:underline">← All platforms</Link>
      {row ? <span className="ml-auto text-sm"><NextStep row={row} /></span> : null}
    </div>
    {query.isError ? <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600"><button type="button" onClick={() => query.refetch()} className="font-semibold underline">Try again</button></div>
      : !target ? <p role="status" className="p-10 text-center text-sm text-slate-600">The schema shows while your workspace is connected.</p>
      : !detail || !row ? <Spinner className="min-h-0 py-10" label="Reading the platform" />
      : <>
        <Summary row={row} detail={detail} />
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-4"><Legend /></div>
        <Actions detail={detail} />
        <Reads detail={detail} />
      </>}
  </ConsoleLayout>
}
