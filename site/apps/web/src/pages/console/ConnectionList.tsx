import { useState, type ReactNode } from 'react'
import { autoUpdate, flip, FloatingFocusManager, FloatingPortal, offset, shift, useClick, useDismiss, useFloating, useInteractions, useRole } from '@floating-ui/react'
import { ConnectionActions, ConnectionActionButton, type ConnectionAction } from './ConnectionActions'

export type BrowserPick = { value: string | null; options: { name: string; label: string; logo: string | null; isDefault: boolean; deprecated?: boolean; installed?: boolean | null }[]; disabled: boolean; onChange: (browser: string) => void; onMove?: (browser: string) => void }
export type GovernorUse = { requests: number; requestsPerDay: number; writes: number; writesPerDay: number; hourRequests: number; cooldownSeconds: number }
export type ConnectionItem = { governor: GovernorUse | null; browser?: BrowserPick; id: string; name: string; homeCountry: string | null; proxyProvider: 'twoCaptcha' | 'byteful' | 'unknown' | null; subtitle: string; icon: ReactNode; status: string; tone: 'active' | 'error' | 'warning' | 'neutral'; checkedAt: string | null; checkNote: string | null; search: string; action: ConnectionAction; browserAction?: ConnectionAction }

function Country({ value }: { value: string | null }) {
  const name = value ? new Intl.DisplayNames(['en'], { type: 'region' }).of(value) ?? value : null
  return <span className={name ? 'text-slate-700' : 'text-slate-400'}>{name ?? 'Not set'}</span>
}

function ConnectionStatus({ item }: { item: ConnectionItem }) {
  return <span className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5 text-sm font-medium ${item.tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : item.tone === 'warning' ? 'border-amber-200 bg-amber-50 text-amber-800' : item.tone === 'active' ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-slate-50 text-slate-600'}`}><span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />{item.status}</span>
}

function LastChecked({ value }: { value: string | null }) {
  const date = value ? new Date(value) : null
  if (!date || !Number.isFinite(date.getTime())) return <span className="whitespace-nowrap text-slate-400">Never checked</span>
  return <time dateTime={date.toISOString()} title={new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'long' }).format(date)} className="inline-flex flex-col gap-0.5 whitespace-nowrap text-sm tabular-nums"><span className="font-medium text-slate-700">{date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })}</span><span className="text-slate-500">{date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })}</span></time>
}

function BrowserSelect({ item }: { item: ConnectionItem }) {
  const pick = item.browser
  const [open, setOpen] = useState(false)
  const { refs, floatingStyles, context } = useFloating({ open, onOpenChange: setOpen, placement: 'bottom-start', strategy: 'fixed', middleware: [offset(6), flip(), shift({ padding: 12 })], whileElementsMounted: autoUpdate })
  const { getReferenceProps, getFloatingProps } = useInteractions([useClick(context), useDismiss(context), useRole(context, { role: 'menu' })])
  if (!pick || !pick.options.length) return <span className="text-slate-400">Not set</span>
  const current = pick.options.find((option) => option.name === pick.value) ?? null
  const choose = (name: string) => {
    setOpen(false)
    if (name === pick.value) return
    if (pick.onMove && name !== 'adsPower') pick.onMove(name)
    else pick.onChange(name)
  }
  return <>
    <button ref={refs.setReference} type="button" disabled={pick.disabled} data-browser-picker={item.id} aria-label={'Browser for ' + item.name + ': ' + (current?.label ?? 'not set')} {...getReferenceProps()} className="inline-flex h-8 w-full max-w-[12rem] items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none hover:bg-slate-50 focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-100 disabled:opacity-50">
      {current?.logo ? <img src={current.logo} alt="" aria-hidden="true" data-browser-logo={pick.value ?? ''} className="size-4 shrink-0 object-contain" /> : null}
      <span className="min-w-0 flex-1 truncate text-left font-medium">{current?.label ?? 'Not set'}</span>
      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" className="shrink-0 text-slate-500"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open ? <FloatingPortal><FloatingFocusManager context={context} modal={false}>
      <div ref={refs.setFloating} style={{ ...floatingStyles, zIndex: 10000 }} {...getFloatingProps()} aria-label={'Browsers for ' + item.name} className="w-64 max-w-[calc(100vw-24px)] rounded-xl border border-slate-200 bg-white p-1.5 font-sans text-sm text-slate-900 shadow-xl">
        {pick.options.map((option) => {
          const isCurrent = option.name === pick.value
          const note = option.installed === false ? 'Not installed here' : isCurrent ? 'Current' : pick.onMove && option.name !== 'adsPower' ? 'Move with its session' : 'Use next time'
          return <button key={option.name} type="button" role="menuitem" onClick={() => choose(option.name)} data-browser-option={option.name} className={'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-200 ' + (isCurrent ? 'bg-blue-50/60' : '')}>
            {option.logo ? <img src={option.logo} alt="" aria-hidden="true" className="size-5 shrink-0 object-contain" /> : <span aria-hidden="true" className="size-5 shrink-0" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{option.label}{option.deprecated ? <span className="ml-1.5 font-normal text-slate-500">deprecated</span> : null}</span><span className={'block text-xs ' + (isCurrent ? 'text-blue-700' : 'text-slate-500')}>{note}</span></span>
          </button>
        })}
      </div>
    </FloatingFocusManager></FloatingPortal> : null}
  </>
}

export function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0
  const tone = ratio >= 1 ? 'bg-red-500' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-[#2A8CFF]'
  return <div className="w-full min-w-[7rem] max-w-[10rem]">
    <span className="tabular-nums">{used}/{limit}</span>
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={'h-full rounded-full ' + tone} style={{ width: Math.round(ratio * 100) + '%' }} /></div>
  </div>
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0
  const tone = ratio >= 1 ? 'bg-red-500' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-[#2A8CFF]'
  return <div className="min-w-0">
    <div className="flex items-baseline justify-between gap-2 text-xs"><span className="text-slate-500">{label}</span><span className="font-medium tabular-nums text-slate-700">{used}/{limit}</span></div>
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={'h-full rounded-full ' + tone} style={{ width: Math.round(ratio * 100) + '%' }} /></div>
  </div>
}

function GovernorCell({ item }: { item: ConnectionItem }) {
  const governor = item.governor
  if (!governor) return <span data-governor={item.id} className="text-slate-400">No calls yet today</span>
  return <div data-governor={item.id} className="w-full max-w-[11rem] space-y-2">
    <Meter label="Requests today" used={governor.requests} limit={governor.requestsPerDay} />
    <Meter label="Writes today" used={governor.writes} limit={governor.writesPerDay} />
    {governor.cooldownSeconds ? <p className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">Cooling down {Math.ceil(governor.cooldownSeconds / 60)} min</p> : null}
  </div>
}

function ConnectionIdentity({ item }: { item: ConnectionItem }) {
  return <div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center text-slate-700">{item.icon}</span><span className="min-w-0"><span className="block break-words font-semibold text-slate-900">{item.name}</span><span className="sr-only">{item.subtitle}</span></span></div>
}

export function ConnectionList({ items, view, label }: { items: ConnectionItem[]; view: 'table' | 'cards'; label: string }) {
  if (view === 'cards') return <div role="list" aria-label={label} className="grid gap-3 px-4 pb-4 sm:grid-cols-2 sm:px-5 lg:grid-cols-3">{items.map((item) => <article role="listitem" key={item.id} aria-label={item.name} className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 text-sm"><ConnectionIdentity item={item} /><div className="mt-4"><ConnectionStatus item={item} />{item.checkNote ? <p className="mt-2 text-sm text-slate-500">{item.checkNote}</p> : null}</div><div className="mt-4 flex items-center justify-between gap-3 text-sm"><span className="text-slate-500">Browser</span><BrowserSelect item={item} /></div><div className="mt-4 flex items-start justify-between gap-3 text-sm"><span className="text-slate-500">Governor today</span><GovernorCell item={item} /></div><div className="mb-4 mt-4 flex items-start justify-between gap-3 text-sm"><span className="text-slate-500">Last checked</span><span className="text-right"><LastChecked value={item.checkedAt} /></span></div><div className="mt-auto flex justify-end border-t border-slate-100 pt-3"><ConnectionActionButton action={item.action} /></div></article>)}</div>
  return <div role="region" aria-label={`${label} table, scroll horizontally for more columns`} tabIndex={0} className="max-w-full overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"><table className="w-full min-w-[1280px] table-fixed text-left text-sm"><caption className="sr-only">{label}</caption><thead className="border-y border-slate-200 bg-slate-50 text-slate-500"><tr><th scope="col" className="w-[16%] px-5 py-3 font-medium">Connection</th><th scope="col" className="w-[14%] px-4 py-3 font-medium">Status</th><th scope="col" className="w-[9%] px-4 py-3 font-medium">Country</th><th scope="col" className="w-[11%] px-4 py-3 font-medium">Proxy provider</th><th scope="col" className="w-[14%] px-4 py-3 font-medium">Browser</th><th scope="col" className="w-[15%] px-4 py-3 font-medium">Governor today</th><th scope="col" className="w-[11%] px-4 py-3 font-medium">Last checked</th><th scope="col" className="w-[10%] px-5 py-3 text-right font-medium">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item.id} className="transition-colors hover:bg-slate-50/60"><th scope="row" className="px-5 py-4 font-normal"><ConnectionIdentity item={item} /></th><td className="px-4 py-4"><ConnectionStatus item={item} />{item.checkNote ? <p className="mt-1.5 text-sm leading-5 text-slate-500">{item.checkNote}</p> : null}</td><td className="px-4 py-4"><Country value={item.homeCountry} /></td><td className="px-4 py-4"><span className={`inline-flex items-center gap-2 ${item.proxyProvider ? 'text-slate-700' : 'text-slate-400'}`}>{item.proxyProvider === 'byteful' || item.proxyProvider === 'twoCaptcha' ? <img src={item.proxyProvider === 'byteful' ? '/logos/byteful.svg' : '/logos/twoCaptcha.png'} alt="" aria-hidden="true" className="size-3.5 shrink-0 object-contain" /> : null}{item.proxyProvider === 'byteful' ? 'Byteful' : item.proxyProvider === 'twoCaptcha' ? '2Captcha' : item.proxyProvider === 'unknown' ? 'Unknown provider' : 'Not set'}</span></td><td className="px-4 py-4"><BrowserSelect item={item} /></td><td className="px-4 py-4 align-middle"><GovernorCell item={item} /></td><td className="px-4 py-4 align-middle"><LastChecked value={item.checkedAt} /></td><td className="px-5 py-4 text-right"><ConnectionActions name={`${item.name} on ${item.subtitle}`} action={item.action} extra={item.browserAction} /></td></tr>)}</tbody></table></div>
}
