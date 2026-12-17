import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { autoUpdate, flip, FloatingFocusManager, FloatingPortal, offset, shift, useClick, useDismiss, useFloating, useInteractions, useRole } from '@floating-ui/react'
import { useClerk } from '@clerk/react'
import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, errorText, sessionKey, useResetPrivate, useSelectedTeam, type SessionView, type WorkspaceView } from '@/lib/controlApi'
import { cn } from '@listeningkit/ui'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRightFromBracket, faCheck, faCreditCard, faHouse, faUserGroup } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import './console.css'
import { Spinner, toast } from '@listeningkit/ui'
import { localConsole } from '@/lib/consoleMode'

export type WorkspaceState = 'notConnected' | 'awaitingConnection' | 'connecting' | 'ready' | 'reconnecting' | 'offline' | 'failed' | 'stateMissing'

const WORKSPACE_COPY: Record<WorkspaceState, { label: string; tone: string }> = {
  notConnected: { label: 'No workspace connected', tone: 'bg-slate-100 text-slate-600 ring-slate-200' },
  awaitingConnection: { label: 'Waiting for your workspace', tone: 'bg-amber-50 text-amber-700 ring-amber-200' },
  connecting: { label: 'Connecting', tone: 'bg-[#EFF6FF] text-[#1B6FD6] ring-[#BFD9FA]' },
  ready: { label: 'Workspace ready', tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  reconnecting: { label: 'Reconnecting', tone: 'bg-amber-50 text-amber-700 ring-amber-200' },
  offline: { label: 'Workspace offline', tone: 'bg-slate-100 text-slate-600 ring-slate-200' },
  failed: { label: 'Setup failed', tone: 'bg-red-50 text-red-700 ring-red-200' },
  stateMissing: { label: 'Workspace data missing', tone: 'bg-red-50 text-red-700 ring-red-200' },
}

const NAV: { to: string; label: string; title: string; tab: boolean; icon: IconDefinition; match: string[] }[] = [
  { to: '/console/start', label: 'Start', title: 'Home', tab: true, icon: faHouse, match: ['/console/start'] },
  { to: '/console/connections', label: 'Connections', title: 'Accounts', tab: true, icon: faUserGroup, match: ['/console/connections', '/console/accounts'] },
  { to: '/console/platforms', label: 'Platforms', title: 'Platforms', tab: false, icon: faUserGroup, match: ['/console/platforms'] },
  { to: '/console/usage', label: 'Usage', title: 'Usage', tab: false, icon: faHouse, match: ['/console/usage'] },
  { to: '/console/events', label: 'Events', title: 'Activity', tab: false, icon: faHouse, match: ['/console/events'] },
  { to: '/console/mcp', label: 'AI clients', title: 'AI apps', tab: false, icon: faHouse, match: ['/console/mcp'] },
  { to: '/console/settings', label: 'Settings', title: 'Settings', tab: false, icon: faHouse, match: ['/console/settings'] },
]

const BILLING_TAB = { to: '/console/subscription', label: 'Billing', title: 'Billing', tab: true, icon: faCreditCard, match: ['/console/subscription'] }
const TABS = localConsole ? NAV.filter((item) => item.tab) : [...NAV.filter((item) => item.tab), BILLING_TAB]
const MORE = NAV.filter((item) => !item.tab)

export function workspaceStateOf(workspaces: WorkspaceView[] | undefined, failed: boolean): WorkspaceState {
  if (failed) return 'stateMissing'
  if (!workspaces) return 'connecting'
  const selected = workspaces.find((workspace) => workspace.selected)
  if (!selected) return 'notConnected'
  if (selected.status === 'ready') return 'ready'
  if (selected.status === 'pending') return 'awaitingConnection'
  if (selected.status === 'connecting') return 'connecting'
  if (selected.status === 'offline') return 'offline'
  return 'failed'
}

export function WorkspaceChip({ state, className }: { state: WorkspaceState; className?: string }) {
  const copy = WORKSPACE_COPY[state]
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ring-1', copy.tone, className)}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {copy.label}
    </span>
  )
}

export function AccountMenu() {
  const clerk = useClerk()
  const { session, team } = useSelectedTeam()
  const queryClient = useQueryClient()
  const resetPrivate = useResetPrivate()
  const navigate = useNavigate()
  const email = session.data?.user.email ?? ''
  const teams = session.data?.teams ?? []
  const [open, setOpen] = useState(false)
  const { refs, floatingStyles, context } = useFloating({ open, onOpenChange: setOpen, placement: 'bottom-end', strategy: 'fixed', middleware: [offset(8), flip(), shift({ padding: 12 })], whileElementsMounted: autoUpdate })
  const { getReferenceProps, getFloatingProps } = useInteractions([useClick(context), useDismiss(context), useRole(context, { role: 'menu' })])
  async function pick(teamId: string) {
    setOpen(false)
    try {
      const next = await api<SessionView>('/session/team', { method: 'POST', body: { teamId } })
      resetPrivate()
      queryClient.setQueryData(sessionKey, next)
      navigate('/console/start')
    } catch (error) {
      toast.error(errorText(error))
    }
  }
  async function signOut() {
    try {
      await api<void>('/auth/logout', { method: 'POST', body: {} })
    } finally {
      await clerk.signOut()
      queryClient.clear()
      navigate('/sign-in', { replace: true })
    }
  }
  const item = 'block w-full rounded-[10px] px-3 py-2 text-left text-[15px] font-bold text-ink hover:bg-[#F8F9FA]'
  return <>
    <button ref={refs.setReference} type="button" {...getReferenceProps()} aria-label="Account" className="flex size-9 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-sm font-bold text-[#2B7FFF] transition-colors hover:bg-[#E0EDFE]">
      {email.slice(0, 1).toUpperCase() || 'L'}
    </button>
    {open ? <FloatingPortal><FloatingFocusManager context={context} modal={false}>
      <div ref={refs.setFloating} style={floatingStyles} {...getFloatingProps()} className="z-[60] w-64 rounded-[20px] border-[3px] border-[#CFE3FB] bg-white p-1.5 font-sans shadow-[0_12px_32px_rgba(13,42,76,0.12)]">
        <p className="truncate px-3 pb-1 pt-2 text-xs text-neutral-500">{email}</p>
        {teams.length > 1 ? <>
          <div className="my-1 h-px bg-[#EEF1F4]" />
          {teams.map((entry) => <button key={entry.id} type="button" onClick={() => pick(entry.id)} className={cn(item, 'flex items-center justify-between')}>{entry.name}{entry.id === team?.id ? <FontAwesomeIcon icon={faCheck} className="size-3 text-[#2A8CFF]" /> : null}</button>)}
        </> : null}
        <div className="my-1 h-px bg-[#EEF1F4]" />
        {MORE.map((entry) => <Link key={entry.to} to={entry.to} onClick={() => setOpen(false)} className={item}>{entry.title}</Link>)}
        <div className="my-1 h-px bg-[#EEF1F4]" />
        <button type="button" onClick={signOut} className={cn(item, 'flex items-center gap-2')}><FontAwesomeIcon icon={faArrowRightFromBracket} className="size-3.5 text-neutral-500" />Sign out</button>
      </div>
    </FloatingFocusManager></FloatingPortal> : null}
  </>
}

export function LocalChip() {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#2A8CFF] px-2.5 py-1.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_1px_2px_rgba(13,42,76,0.25)] sm:text-sm" title="Local console: no sign-in, no team">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
      This machine
    </span>
  )
}

export function Scribble({ children }: { children: ReactNode }) {
  return <span className="font-['Cabin_Sketch',cursive] font-bold tracking-normal text-[#2A8CFF] [paint-order:stroke_fill] [-webkit-text-stroke:1px_#0D2A4C]">{children}</span>
}

export function Marked({ children }: { children: ReactNode }) {
  return <span className="font-bold text-[#2A8CFF] underline decoration-dashed decoration-2 underline-offset-4">{children}</span>
}

export function PageHero({ title, lede, eyebrow, children }: { title: ReactNode; lede: ReactNode; eyebrow?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8">
      {eyebrow ? <p className="text-[15px] font-bold text-ink/40">{eyebrow}</p> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="mt-1.5 text-[38px] font-black leading-[1.04] tracking-[-1.2px] text-ink sm:text-[52px] sm:tracking-[-1.6px]">{title}</h1>
          {lede ? <p className="mt-3 max-w-xl text-[17px] font-medium leading-7 text-[#5B6B7E] sm:text-[19px]">{lede}</p> : null}
        </div>
        {children}
      </div>
    </header>
  )
}

export function SectionHeading({ title, count, quiet = false }: { title: ReactNode; count?: number; quiet?: boolean }) {
  return (
    <div className={cn('mb-4 flex items-baseline gap-2', quiet ? 'mt-8' : '')}>
      <h2 className={cn('font-black tracking-[-0.8px] text-ink', quiet ? 'text-xl' : 'text-[28px] sm:text-[34px]')}>{title}</h2>
      {count === undefined ? null : <span className="text-[15px] font-bold text-ink/40">{count}</span>}
    </div>
  )
}

export const brand = {
  panel: 'overflow-hidden rounded-[24px] border-[3px] border-[#CFE3FB] bg-white',
  frame: 'rounded-[24px] bg-[#F8F9FA] p-2',
  frameOn: 'rounded-[24px] bg-[#2A8CFF] p-2',
  inner: 'h-full rounded-[18px] bg-white p-5',
  tile: 'flex items-center gap-3 rounded-[16px] bg-[#F8F9FA] px-4 py-3.5 text-left text-base font-bold text-ink transition-colors duration-150 hover:bg-[#EEF1F4] disabled:opacity-50',
  tileIcon: 'flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-white text-ink shadow-[0_1px_2px_rgba(13,42,76,0.12)]',
  blue: 'inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[#2A8CFF] px-5 text-base font-bold text-white shadow-[inset_0_1px_0_#5da8ff,inset_0_-2px_0_#117eff,0_0_3px_rgba(0,0,0,0.2)] transition-transform active:translate-y-[2px] disabled:opacity-50',
  ink: 'inline-flex h-10 items-center justify-center gap-2 rounded-[12px] bg-ink px-4 text-sm font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),inset_0_-2px_0_rgba(0,0,0,0.6),0_0_3px_rgba(0,0,0,0.2)] transition-transform active:translate-y-[2px] disabled:opacity-50',
  white: 'inline-flex h-10 items-center justify-center gap-2 rounded-[12px] bg-white px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgba(13,42,76,0.15),0_0_3px_rgba(0,0,0,0.2)] transition-transform active:translate-y-[2px] disabled:opacity-50',
  muted: 'text-[#5B6B7E] font-medium',
}

export function ConsoleLayout({ title, subtitle, eyebrow, children, wide = false }: { title: ReactNode; subtitle: ReactNode; eyebrow?: ReactNode; children: ReactNode; wide?: boolean }) {
  const { pathname, search } = useLocation()
  const active = useMemo(() => TABS.find((item) => item.match.some((path) => pathname.startsWith(path)))?.to ?? '', [pathname])
  const { session, team } = useSelectedTeam()

  useEffect(() => {
    const root = document.documentElement
    root.classList.add('lk-console-scroll')
    return () => root.classList.remove('lk-console-scroll')
  }, [])

  if (!localConsole) {
    if (session.isLoading) return <div className="relative z-10 grid min-h-screen place-items-center bg-white"><Spinner label="Loading" /></div>
    if (session.isError) return <div className="relative z-10 grid min-h-screen place-items-center bg-white px-6 text-center text-sm text-neutral-500">Could not reach ListeningKit. Check your connection and refresh.</div>
    if (!session.data) return <Navigate to={`/sign-in?returnPath=${encodeURIComponent(pathname + search)}`} replace />
    if (!team) return <Navigate to="/teams" replace />
  }

  const pill = 'flex items-center gap-1.5 rounded-[16px] bg-[#F8F9FA] p-1.5 shadow-[0_2px_14px_rgba(13,42,76,0.08)]'
  return (
    <div className="relative z-10 min-h-screen bg-white font-sans text-ink antialiased">
      <header className="sticky top-0 z-50 bg-gradient-to-b from-white via-white/90 to-white/0">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3.5 sm:px-5">
          <Link to="/console/start" className={pill} aria-label="log home">
            <img src="/logo.svg" alt="" className="size-9 rounded-[11px]" />
            <span className="max-w-[10rem] truncate pl-1 pr-2.5 text-base font-bold">{localConsole ? 'This machine' : team?.name ?? 'log'}</span>
          </Link>
          <nav aria-label="Console" className={cn(pill, 'mx-auto hidden md:flex')}>
            {TABS.map((item) => (
              <NavLink key={item.to} to={item.to} aria-current={active === item.to ? 'page' : undefined} className={cn('rounded-[12px] px-4 py-2 text-[15px] font-bold transition-colors duration-150', active === item.to ? 'bg-[#2A8CFF] text-white shadow-[inset_0_1px_0_#5da8ff,inset_0_-2px_0_#117eff,0_0_3px_rgba(0,0,0,0.2)]' : 'text-[#4A5B70] hover:text-ink')}>
                {item.title}
              </NavLink>
            ))}
          </nav>
          <div className={cn(pill, 'ml-auto md:ml-0')}>{localConsole ? <span className="px-2 text-sm font-bold text-ink/40">Local</span> : <AccountMenu />}</div>
        </div>
      </header>
      <main className={cn('mx-auto w-full px-4 pb-32 pt-6 sm:px-5 sm:pt-10 md:pb-20', wide ? 'max-w-5xl' : 'max-w-[880px]')}>
        {title ? <PageHero title={title} lede={subtitle} eyebrow={eyebrow} /> : null}
        {children}
      </main>
      <nav aria-label="Console sections" style={{ gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }} className="fixed inset-x-0 bottom-0 z-50 grid border-t border-[#EEF1F4] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {TABS.map((item) => (
          <NavLink key={item.to} to={item.to} aria-current={active === item.to ? 'page' : undefined} className={cn('flex flex-col items-center gap-1 py-2.5 text-xs font-bold', active === item.to ? 'text-[#2A8CFF]' : 'text-[#8796A8]')}>
            <FontAwesomeIcon icon={item.icon} className="size-[18px]" />
            {item.title}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
