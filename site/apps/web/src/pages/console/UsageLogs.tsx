import { Link } from 'react-router-dom'
import { useId, useMemo, useState } from 'react'
import { usageKindLabels, type UsageCall } from './usageData'
import { actionText, platformLabel } from './eventsData'
import { EventLogo } from './EventLogo'
import { EventStatus } from './EventsPage'

function elapsed(time: number, asOf: string) {
  const seconds = Math.max(0, (Date.parse(asOf) - time) / 1000)
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

const duration = (ms: number) => ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`
const clock = (time: number) => new Date(time).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC' })
const detailOf = (call: UsageCall) => call.action ? actionText({ tool: call.name, ...call.action }) : call.detail ?? usageKindLabels[call.kind]
const statusOf = (call: UsageCall) => (call.status === 'failed' ? 'failed' : 'succeeded') as 'failed' | 'succeeded'

export function UsageLogs({ requests, asOf }: { requests: UsageCall[]; asOf: string }) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const tooltipId = useId()
  const chronological = useMemo(() => [...requests].reverse(), [requests])
  const activeIndex = chronological.findIndex((request) => request.id === activeId)
  const active = activeIndex < 0 ? null : chronological[activeIndex]
  const maximum = Math.max(1, ...requests.map((request) => request.durationMs))
  return <section className="min-w-0 rounded-xl bg-white p-5 sm:p-6" aria-label="Recent call logs">
    <div className="flex items-center justify-between gap-4">
      <div><h2 className="text-lg font-semibold text-[#0D2A4C]">Logs</h2><p className="mt-1 text-sm text-slate-600">Last {requests.length} {requests.length === 1 ? 'request' : 'requests'}</p></div>
      <Link to="/console/events" aria-label="View all logs" className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xl text-slate-600 transition-colors hover:bg-slate-50">›</Link>
    </div>
    {requests.length ? <>
      <div className="relative my-7" onMouseLeave={() => setActiveId(null)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setActiveId(null) }} onKeyDown={(event) => { if (event.key === 'Escape') setActiveId(null) }}>
        {active ? <div id={tooltipId} role="tooltip" className="pointer-events-none absolute bottom-full z-40 mb-3 w-[min(280px,100%)] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl" style={{ left: `clamp(0px, calc(${(activeIndex + 0.5) / chronological.length * 100}% - 140px), max(0px, 100% - 280px))` }}>
          <p className="mb-3 text-sm font-semibold text-slate-600">{new Date(active.time).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC' })} UTC</p>
          <div className="mb-2 flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-900"><EventStatus status={statusOf(active)} /><span className="truncate" title={active.name}>{active.name}</span></div>
          <p className="mb-3 text-sm text-slate-600">{detailOf(active)}</p>
          <dl className="space-y-2 text-sm text-slate-600"><div className="flex justify-between gap-3"><dt>Kind</dt><dd className="font-medium text-slate-900">{usageKindLabels[active.kind]}</dd></div>{active.platform ? <div className="flex justify-between gap-3"><dt>Platform</dt><dd className="font-medium text-slate-900">{platformLabel(active.platform)}</dd></div> : null}<div className="flex justify-between gap-3"><dt>Duration</dt><dd className="font-medium tabular-nums text-slate-900">{duration(active.durationMs)}</dd></div><div className="flex justify-between gap-3"><dt>When</dt><dd className="font-medium text-slate-900">{elapsed(active.time, asOf)}</dd></div></dl>
        </div> : null}
        <div className="grid h-10 gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(1, chronological.length)}, minmax(0, 1fr))` }} role="group" aria-label="Recent request durations, oldest to newest">
          {chronological.map((request) => <button type="button" key={request.id} aria-label={`${request.name}, ${request.status}, ${duration(request.durationMs)}`} aria-describedby={activeId === request.id ? tooltipId : undefined} onMouseEnter={() => setActiveId(request.id)} onFocus={() => setActiveId(request.id)} onClick={() => setActiveId(request.id)} className="flex h-10 min-w-0 items-end rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2"><span className={`block w-full rounded-[1px] transition-colors ${request.status === 'failed' ? 'bg-red-500' : activeId === request.id ? 'bg-[#2A8CFF]' : 'bg-slate-500'}`} style={{ height: Math.max(6, request.durationMs / maximum * 40) }} /></button>)}
        </div>
      </div>
      <ul className="divide-y divide-slate-100">{requests.slice(0, 6).map((entry) => <li key={entry.id} data-usage-call={entry.id} className="flex min-w-0 items-center gap-3 py-2.5 text-sm">
        <EventStatus status={statusOf(entry)} />
        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center text-slate-600">{entry.platform ? <EventLogo platform={entry.platform} /> : null}</span>
        <span className="min-w-0 flex-1"><span title={entry.name} className={`block truncate font-semibold text-slate-900 ${entry.action ? 'font-mono text-[13px]' : ''}`}>{entry.name}</span><span title={detailOf(entry)} className="block truncate text-slate-500">{detailOf(entry)}</span></span>
        <span className="shrink-0 text-right tabular-nums"><span className="block font-medium text-slate-900">{duration(entry.durationMs)}</span><time dateTime={new Date(entry.time).toISOString()} title={elapsed(entry.time, asOf)} className="block text-slate-500">{clock(entry.time)} UTC</time></span>
      </li>)}</ul>
    </> : <p className="mt-7 text-sm text-slate-600">No requests recorded in the last 30 days.</p>}
  </section>
}
