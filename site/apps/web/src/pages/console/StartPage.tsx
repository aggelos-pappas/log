import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight, faCheck, faCopy, faDesktop, faDownload, faRotateRight, faSpinner } from '@fortawesome/free-solid-svg-icons'
import { cn, Spinner, toast } from '@listeningkit/ui'
import { api, ControlError, errorText, HOSTED_MCP_URL, useBilling, useSelectedTeam, useWorkspaces, type BillingView, type PlanView, type WorkspaceView } from '@/lib/controlApi'
import { localConsole } from '@/lib/consoleMode'
import { useErrorToast } from '@/lib/useErrorToast'
import { brand, ConsoleLayout, Marked, Scribble, SectionHeading } from './ConsoleLayout'
import { PLATFORMS, type Platform } from './ConnectionsPage'
import { PlatformSignInDialog } from './PlatformSignInDialog'
import { loadConnections, type LocalConnection } from './connectionsData'
import type { ConsoleTarget } from './consoleClient'
import { loadLocalStart } from './startData'
import { readFirstResult, READ_TOOLS } from './firstResult'
import { homeAccounts } from './homeReads'
import { EXTENSION_ZIP, ExtensionConnect, browserIdentity, useBrowserSessions } from './ExtensionConnect'
import { signInAccount } from './connectionsData'

const AGENT_SETUP = 'set up log — https://log.listeningkit.com/mcp'
const WHERE_KEY = 'logSetupWhere'
const WANT_KEY = 'logSetupAccounts'
const PICKED_KEY = 'logSetupAccountsPicked'
const QUICK_PLATFORMS = ['x', 'discord', 'linkedin', 'instagram', 'slack', 'reddit']
const AVATAR_COLORS = ['#2A8CFF', '#0D2A4C', '#61A5F0', '#1B6FD6']
const HEADLINE = 'mt-6 text-[38px] font-black leading-[1.04] tracking-[-1.2px] sm:text-[52px] sm:tracking-[-1.6px]'
const LEDE = 'mt-3 text-[17px] font-medium leading-7 text-[#5B6B7E] sm:text-[19px]'

type Where = 'cloud' | 'computer'

function remembered(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

function remember(key: string, value: string | null) {
  try { if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value) } catch { return }
}

function planName(plan: string | null | undefined): string {
  return plan ? `${plan[0].toUpperCase()}${plan.slice(1)}` : ''
}

function platformOf(account: LocalConnection): Platform | undefined {
  return PLATFORMS.find((entry) => entry.service === (account.platform === 'twitter' ? 'x' : account.platform))
}

function Working({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-2.5 text-base font-medium text-[#5B6B7E]"><FontAwesomeIcon icon={faSpinner} className="size-4 animate-spin text-[#2A8CFF] motion-reduce:animate-none" />{children}</span>
}

function CopyField({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(value) } catch { return }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-[14px] bg-[#F8F9FA] p-2 pl-3.5">
      <code className="min-w-0 flex-1 truncate font-sans text-[15px] font-medium text-ink">{value}</code>
      <button type="button" onClick={copy} aria-label={label ?? 'Copy'} className={brand.white}>
        <FontAwesomeIcon icon={copied ? faCheck : faCopy} className="size-3" />
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

function Stepper({ step, total }: { step: number; total: number }) {
  return (
    <div>
      <p className="text-[15px] font-bold text-ink/40">Step {step} of {total}</p>
      <div className="mt-2 flex gap-1.5">{Array.from({ length: total }, (_, index) => <i key={index} className={cn('h-1.5 flex-1 rounded-full', index < step ? 'bg-[#2A8CFF]' : 'bg-[#EEF1F4]')} />)}</div>
    </div>
  )
}

export const LINK_COMMANDS = {
  windows: '$env:LOG_LINK="1"; irm https://log.listeningkit.com/install.ps1 | iex',
  unix: 'curl -fsSL https://log.listeningkit.com/install.sh | LOG_LINK=1 sh',
}

function ComputerSetup() {
  const [os, setOs] = useState<'windows' | 'unix'>(() => (typeof navigator !== 'undefined' && /Win/i.test(navigator.userAgent) ? 'windows' : 'unix'))
  const tab = (value: 'windows' | 'unix', label: string) => (
    <button type="button" aria-pressed={os === value} onClick={() => setOs(value)} className={cn('rounded-[10px] px-3.5 py-1.5 text-sm font-bold transition-colors', os === value ? 'bg-white text-ink shadow-[0_1px_2px_rgba(13,42,76,0.12)]' : 'text-[#5B6B7E] hover:text-ink')}>{label}</button>
  )
  return (
    <div className="space-y-6">
      <div className={brand.frame}><div className={brand.inner}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-lg font-black tracking-[-0.3px]">Paste this into {os === 'windows' ? 'PowerShell' : 'Terminal'}</p>
          <div className="flex gap-1 rounded-[12px] bg-[#F8F9FA] p-1">{tab('windows', 'Windows')}{tab('unix', 'Mac & Linux')}</div>
        </div>
        <CopyField value={LINK_COMMANDS[os]} label="Copy install command" />
        <p className="mt-3 font-medium leading-6 text-[#5B6B7E]">It installs log, then opens this site to approve your computer. Press Approve and you're done.</p>
      </div></div>
      <p className="text-sm font-medium text-[#8796A8]">Already have log? Run <code className="font-sans font-bold text-ink">log runtime link</code> instead.</p>
      <Working>Waiting for your computer</Working>
    </div>
  )
}

export function PlatformTiles({ onPick, disabled = false, all = false }: { onPick: (platform: Platform) => void; disabled?: boolean; all?: boolean }) {
  const [more, setMore] = useState(all)
  const shown = more ? PLATFORMS : PLATFORMS.filter((platform) => QUICK_PLATFORMS.includes(platform.service))
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {shown.map((platform) => (
          <button key={platform.service} type="button" disabled={disabled} onClick={() => onPick(platform)} aria-haspopup="dialog" aria-label={`Sign in to ${platform.label}`} className={brand.tile}>
            <span className={brand.tileIcon}><FontAwesomeIcon icon={platform.icon} className="size-4" /></span>
            {platform.label}
          </button>
        ))}
      </div>
      {more ? null : <button type="button" onClick={() => setMore(true)} className="mt-4"><Marked>More platforms</Marked></button>}
    </div>
  )
}

function WaitingPanel({ target, account }: { target: ConsoleTarget; account: LocalConnection }) {
  const query = useQuery({
    queryKey: ['firstResult', target.kind === 'hosted' ? target.teamId : 'local', account.id],
    queryFn: () => readFirstResult(target, account),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  })
  const platform = platformOf(account)
  const people = query.data?.people ?? []
  const recent = READ_TOOLS[account.platform]?.shows === 'recent'
  return (
    <section className={brand.panel}>
      <div className="flex items-center gap-2.5 border-b border-[#EEF1F4] px-4 py-3.5 sm:px-5">
        <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
        <b className="min-w-0 flex-1 truncate text-base font-bold">{platform?.label ?? account.platform} · {account.name}</b>
        {query.data ? <span className="rounded-[10px] bg-[#EFF6FF] px-2.5 py-1 text-[13px] font-bold text-[#2B7FFF]">{recent ? 'Recent chats' : `${people.length} waiting`}</span> : null}
        <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Read again" className="flex size-8 items-center justify-center rounded-[10px] text-[#8796A8] hover:bg-[#F8F9FA] hover:text-ink disabled:opacity-50">
          <FontAwesomeIcon icon={faRotateRight} className={cn('size-3.5', query.isFetching ? 'animate-spin motion-reduce:animate-none' : '')} />
        </button>
      </div>
      {query.isLoading ? <div className="px-5 py-5"><Working>Reading {account.name}…</Working></div>
        : query.isError ? <p className="px-5 py-5 text-base font-medium text-[#5B6B7E]">{errorText(query.error)}</p>
        : people.length ? people.map((person, index) => (
          <div key={`${person.who}-${index}`} className="flex items-start gap-3.5 border-b border-[#EEF1F4] px-4 py-4 last:border-0 sm:px-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] text-base font-black text-white" style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}>{person.who.replace(/^@/, '').slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <p><span className="font-bold">{person.who}</span><span className="ml-1.5 text-sm font-medium text-[#8796A8]">{person.when}</span></p>
              {person.text ? <p className="mt-0.5 font-medium text-[#4A5B70]">{person.text}</p> : null}
            </div>
          </div>
        ))
        : <p className="px-5 py-5 text-base font-medium text-[#5B6B7E]">{recent ? 'No chats yet.' : 'Nobody is waiting on you here.'}</p>}
    </section>
  )
}

function ConnectedPanel({ accounts }: { accounts: LocalConnection[] }) {
  return (
    <section className={brand.panel}>
      <div className="flex items-center gap-2.5 border-b border-[#EEF1F4] px-4 py-3.5 sm:px-5">
        <b className="min-w-0 flex-1 truncate text-base font-bold">Your other accounts</b>
        <Link to="/console/connections" className="text-sm font-bold text-[#2B7FFF]">Manage</Link>
      </div>
      {accounts.map((account) => {
        const platform = platformOf(account)
        const connected = account.state === 'loggedIn'
        return (
          <div key={account.id} className="flex items-center gap-3.5 border-b border-[#EEF1F4] px-4 py-3.5 last:border-0 sm:px-5">
            <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
            <span className="min-w-0 flex-1 truncate font-bold">{platform?.label ?? account.platform} · {account.name}</span>
            <span className={cn('text-sm font-bold', connected ? 'text-[#2B7FFF]' : 'text-[#8796A8]')}>{connected ? 'Connected' : account.state === 'loggedOut' ? 'Sign in again' : 'Not checked yet'}</span>
          </div>
        )
      })}
    </section>
  )
}

function UseIt() {
  return (
    <section className="mt-16">
      <SectionHeading title={<>Use it <Marked>anywhere</Marked>.</>} />
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className={brand.frame}><div className={brand.inner}>
          <h3 className="text-xl font-black tracking-[-0.4px]">On your phone</h3>
          <p className="mt-1.5 font-medium leading-6 text-[#5B6B7E]">In the Claude or ChatGPT app, add a connector with this link. Then ask “who is waiting on me?”</p>
          <CopyField value={HOSTED_MCP_URL} label="Copy connector link" />
        </div></div>
        <div className={brand.frame}><div className={brand.inner}>
          <h3 className="text-xl font-black tracking-[-0.4px]">On your computer</h3>
          <p className="mt-1.5 font-medium leading-6 text-[#5B6B7E]">In Claude Code, Codex or Cursor, send this once.</p>
          <CopyField value={AGENT_SETUP} label="Copy setup message" />
        </div></div>
      </div>
    </section>
  )
}

function LocalHome() {
  const query = useQuery({ queryKey: ['consoleStart'], queryFn: ({ signal }) => loadLocalStart(signal), retry: false, refetchOnWindowFocus: false })
  useErrorToast(query.isError, query.error, 'Could not read this machine.')
  const data = query.data
  return (
    <ConsoleLayout eyebrow="Local" title={<>This <Scribble>machine</Scribble>.</>} subtitle="log runs here. Your agent talks to it directly.">
      <div className={brand.frame}><div className={brand.inner}>
        {data ? (
          <dl>
            {[['Accounts', String(data.accounts)], ['MCP', data.mcp.running ? 'Running' : 'Not running yet'], ['Last activity', data.lastEventAt ? new Date(data.lastEventAt).toLocaleString() : 'None yet']].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-[#EEF1F4] py-3 font-medium last:border-0"><dt className="text-[#8796A8]">{label}</dt><dd className="font-bold">{value}</dd></div>)}
          </dl>
        ) : <Spinner className="min-h-0 py-4" label="Reading this machine" />}
      </div></div>
      <UseIt />
    </ConsoleLayout>
  )
}

function HostedHome() {
  const { team } = useSelectedTeam()
  const teamId = team?.id ?? null
  const owner = team?.role === 'owner' || team?.role === 'admin'
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const workspaces = useWorkspaces(teamId)
  const billing = useBilling(teamId)
  const [where, setWhere] = useState<Where | null>(() => remembered(WHERE_KEY) as Where | null)
  const [plan, setPlan] = useState<PlanView['id'] | null>(null)
  const [busy, setBusy] = useState(false)
  const [signIn, setSignIn] = useState<Platform | null>(null)
  const starting = useRef(false)

  const list = (workspaces.data ?? []).filter((workspace) => workspace.status !== 'revoked')
  const hosted = list.find((workspace) => workspace.provider === 'hosted') ?? null
  const selected = list.find((workspace) => workspace.selected) ?? hosted ?? list[0] ?? null
  const ready = selected?.status === 'ready'
  const active = billing.data?.status === 'active'
  const target: ConsoleTarget | null = ready && teamId ? { kind: 'hosted', teamId } : null
  const connections = useQuery({ queryKey: ['consoleConnections', teamId], queryFn: ({ signal }) => loadConnections(target!, signal), enabled: Boolean(target), retry: false, refetchInterval: (state) => (state.state.data?.accounts.length ? false : 5000) })
  const accounts = connections.data?.accounts ?? []
  const home = homeAccounts(accounts)

  useEffect(() => {
    const sessionId = params.get('session')
    if (params.get('checkout') !== 'done' || !teamId) return
    setWhere('cloud')
    remember(WHERE_KEY, 'cloud')
    if (!sessionId) return
    api<BillingView>(`/teams/${teamId}/billing/confirm`, { method: 'POST', body: { sessionId } })
      .then((view) => { queryClient.setQueryData(['controlBilling', teamId], view); toast.success('Paid. Your cloud machine is starting.') })
      .catch((error) => toast.error(errorText(error)))
      .finally(() => setParams({}, { replace: true }))
  }, [params, teamId, queryClient, setParams])

  useEffect(() => {
    if (!teamId || !active || hosted || !owner || starting.current || workspaces.isLoading) return
    starting.current = true
    api<WorkspaceView>(`/teams/${teamId}/workspaces`, { method: 'POST', body: { provider: 'hosted' } })
      .then(() => queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] }))
      .catch((error) => { starting.current = false; toast.error(errorText(error)) })
  }, [teamId, active, hosted, owner, workspaces.isLoading, queryClient])

  useEffect(() => {
    if (!teamId || ready || (!selected && where !== 'computer')) return
    const timer = window.setInterval(() => queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] }), 3000)
    return () => window.clearInterval(timer)
  }, [teamId, ready, selected, where, queryClient])

  async function startAgain() {
    if (!teamId) return
    setBusy(true)
    try {
      await api<WorkspaceView>(`/teams/${teamId}/workspaces`, { method: 'POST', body: { provider: 'hosted' } })
      await queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] })
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  function choose(next: Where | null) {
    setWhere(next)
    remember(WHERE_KEY, next)
  }

  async function checkout() {
    if (!teamId || !plan) return
    setBusy(true)
    try {
      const answer = await api<{ url: string }>(`/teams/${teamId}/billing/checkout`, { method: 'POST', body: { plan } })
      window.location.assign(answer.url)
    } catch (error) {
      toast.error(errorText(error))
      setBusy(false)
    }
  }

  const browser = useBrowserSessions()
  const [wanted, setWanted] = useState<string[]>(() => { try { const list = JSON.parse(remembered(WANT_KEY) ?? '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [] } catch { return [] } })
  const [pickedNow, setAccountsPicked] = useState<boolean | null>(null)
  const accountsPicked = pickedNow ?? (teamId !== null && remembered(PICKED_KEY) === teamId)
  const [keep, setKeep] = useState<string[]>([])
  const [connectState, setConnectState] = useState<Record<string, 'busy' | 'done' | 'failed' | 'full'>>({})
  const connectingNow = useRef(false)

  useEffect(() => { if (browser.sessions) setKeep(browser.sessions.map((session) => session.platform)) }, [browser.sessions])

  useEffect(() => {
    if (!target || !wanted.length || connectingNow.current || !browser.present || browser.sessions === null) return
    connectingNow.current = true
    const sessions = browser.sessions
    void (async () => {
      for (const name of wanted) {
        const session = sessions.find((entry) => entry.platform === name)
        if (!session) { setConnectState((current) => ({ ...current, [name]: 'failed' })); continue }
        setConnectState((current) => ({ ...current, [name]: 'busy' }))
        try {
          const answer = await signInAccount(target, { platform: name, method: 'cookies', account: 'browser', cookies: session.cookies, source: 'browser', browser: browserIdentity() })
          setConnectState((current) => ({ ...current, [name]: answer.signedIn ? 'done' : 'failed' }))
        } catch (error) {
          setConnectState((current) => ({ ...current, [name]: error instanceof ControlError && error.code === 'planLimitReached' ? 'full' : 'failed' }))
        }
      }
      await connections.refetch()
      window.setTimeout(() => { remember(WANT_KEY, null); setWanted([]) }, 1200)
    })()
  }, [target, wanted, browser.present, browser.sessions, connections])

  function pickAccounts(list: string[] | null) {
    if (list === null) { remember(PICKED_KEY, null); setAccountsPicked(false); return }
    remember(WANT_KEY, list.length ? JSON.stringify(list) : null)
    setWanted(list)
    remember(PICKED_KEY, teamId)
    setAccountsPicked(true)
    if (!browser.present && !list.length) toast.success('You can connect accounts after the plan.')
  }

  const dialog = signIn && target ? <PlatformSignInDialog platform={signIn} target={target} accounts={accounts} onClose={() => setSignIn(null)} onSignedIn={() => { setSignIn(null); void connections.refetch(); toast.success('Connected. Reading it now.') }} /> : null

  if (workspaces.isLoading || billing.isLoading) return <ConsoleLayout title="" subtitle=""><Spinner className="py-24" label="Loading" /></ConsoleLayout>

  if (ready && accounts.length > 0 && !wanted.length && target) {
    const names = [...new Set(home.read.map((account) => platformOf(account)?.label ?? account.platform))]
    return (
      <ConsoleLayout
        eyebrow={hosted ? `Running in the cloud${billing.data?.plan ? ` · ${planName(billing.data.plan)} plan` : ''}` : 'Running on your computer'}
        title={<>Who’s <Scribble>waiting</Scribble> on you.</>}
        subtitle={names.length ? <>log reads your {names.map((name, index) => <span key={name}>{index ? (index === names.length - 1 ? ' and ' : ', ') : ''}<Marked>{name}</Marked></span>)}. Answer them here, or ask your AI from your phone.</> : 'Ask your AI to read and reply on your accounts.'}
      >
        <div className="space-y-5">
          {home.read.map((account) => <WaitingPanel key={account.id} target={target} account={account} />)}
          {home.listed.length ? <ConnectedPanel accounts={home.listed} /> : null}
        </div>
        <UseIt />
        {dialog}
      </ConsoleLayout>
    )
  }

  const plans = billing.data?.plans ?? []
  const planCards = (
    <div className="mt-7 grid gap-3.5 sm:grid-cols-3">
      {plans.map((entry) => (
        <button key={entry.id} type="button" aria-pressed={plan === entry.id} onClick={() => setPlan(entry.id)} className={cn('block w-full text-left transition-colors duration-150', plan === entry.id ? brand.frameOn : brand.frame)}>
          <span className={cn(brand.inner, 'block')}>
            <span className="block text-xl font-black tracking-[-0.4px]">{entry.name}</span>
            <span className="mt-1 block font-medium text-[#5B6B7E]">Up to {entry.accounts} accounts</span>
            <span className="mt-3 block text-[34px] font-black tracking-[-1px]">${entry.monthlyUsd}<span className="text-[15px] font-medium tracking-normal text-[#8796A8]"> /month</span></span>
          </span>
        </button>
      ))}
    </div>
  )

  if (where === 'computer' && !ready) {
    return (
      <ConsoleLayout title="" subtitle="">
        <h1 className={HEADLINE}>Run log on your <Scribble>computer</Scribble>.</h1>
        <p className={cn(LEDE, 'mb-8')}>One command and one click. This page moves on by itself when your computer connects.</p>
        <ComputerSetup />
        <div className="mt-8"><button type="button" onClick={() => choose(null)} className={brand.white}>Use the cloud instead</button></div>
      </ConsoleLayout>
    )
  }

  if (ready && wanted.length) {
    return (
      <ConsoleLayout title="" subtitle="">
        <h1 className={HEADLINE}>Connecting your <Scribble>accounts</Scribble>.</h1>
        <p className={LEDE}>Copying the accounts from this computer to your cloud machine. This only happens once.</p>
        <div className={cn(brand.panel, 'mt-7')}>
          {wanted.map((name) => {
            const platform = PLATFORMS.find((entry) => entry.service === name)
            const state = connectState[name]
            return (
              <div key={name} className="flex items-center gap-3.5 border-b border-[#EEF1F4] px-4 py-3.5 last:border-0 sm:px-5">
                <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
                <span className="flex-1 font-bold">{platform?.label ?? name}</span>
                {state === 'done' ? <span className="font-bold text-[#2B7FFF]"><FontAwesomeIcon icon={faCheck} className="mr-1.5 size-3.5" />Connected</span> : state === 'failed' || state === 'full' ? <span className="font-medium text-[#8796A8]">{state === 'full' ? 'Your plan is full' : 'Didn’t connect'}</span> : <Working>{state === 'busy' ? 'Connecting' : 'Waiting'}</Working>}
              </div>
            )
          })}
        </div>
        {!browser.present ? <p className="mt-5 font-medium text-[#5B6B7E]">Open this page in the browser with the log extension to finish, or <button type="button" onClick={() => { remember(WANT_KEY, null); setWanted([]) }}><Marked>connect them one by one</Marked></button>.</p> : null}
      </ConsoleLayout>
    )
  }

  if (ready && accounts.length > 0) return null

  if (ready) {
    return (
      <ConsoleLayout title="" subtitle="">
        <h1 className={HEADLINE}>Connect your <Scribble>accounts</Scribble>.</h1>
        <p className={LEDE}>Your machine is running. Use the accounts already signed in on this computer, or sign in to one.</p>
        <div className="mt-7"><ExtensionConnect prompt target={target} onSignedIn={() => { void connections.refetch() }} /><PlatformTiles onPick={setSignIn} /></div>
        {dialog}
      </ConsoleLayout>
    )
  }

  if (active) {
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={3} total={3} />
        <h1 className={HEADLINE}>Starting your <Scribble>machine</Scribble>.</h1>
        <p className={LEDE}>{planName(billing.data?.plan)} plan, paid. This takes about a minute{wanted.length ? ', then your accounts connect by themselves' : ''}.</p>
        <div className="mt-7">{hosted?.status === 'incompatible' ? <div><p className="font-medium text-[#5B6B7E]">It didn’t start. Nothing is lost and you won’t be charged again.</p>{owner ? <button type="button" disabled={busy} onClick={startAgain} className={cn(brand.blue, 'mt-5')}>{busy ? 'Starting…' : 'Start it again'}</button> : null}</div> : <Working>Starting it for you</Working>}</div>
      </ConsoleLayout>
    )
  }

  if (billing.data?.status === 'pastDue') {
    return (
      <ConsoleLayout title="" subtitle="">
        <h1 className={HEADLINE}>Your payment didn’t <Scribble>go through</Scribble>.</h1>
        <p className={LEDE}>Your cloud machine is paused and everything on it is kept. It starts again as soon as the payment clears.</p>
        <div className="mt-7">{owner ? <Link to="/console/subscription" className={brand.blue}>Update your card</Link> : <p className="font-medium text-[#5B6B7E]">Ask your team owner to update the card.</p>}</div>
      </ConsoleLayout>
    )
  }

  if (!accountsPicked) {
    const found = browser.sessions ?? []
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={1} total={3} />
        <h1 className={HEADLINE}>Your <Scribble>accounts</Scribble>.</h1>
        <p className={LEDE}>{browser.present ? 'These are signed in on this computer. Keep the ones log should use.' : 'log can use the accounts already signed in on this computer, so you don’t sign in again.'}</p>
        <div className="mt-7">
          {!browser.present ? (
            <div className={brand.frameOn}><div className={cn(brand.inner, 'flex flex-wrap items-center gap-4')}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-[#2B7FFF]"><FontAwesomeIcon icon={faDesktop} className="size-5" /></span>
              <p className="min-w-0 flex-1 font-medium text-[#5B6B7E]"><span className="block text-lg font-black tracking-[-0.3px] text-ink">Add the log extension to Chrome</span>It lets this page see which accounts you’re signed in to, and only when you ask. This page carries on by itself once it’s added.</p>
              <a href={EXTENSION_ZIP} download className={brand.blue}><FontAwesomeIcon icon={faDownload} className="size-4" />Get the extension</a>
            </div></div>
          ) : browser.sessions === null ? <Working>Looking at this computer…</Working>
            : found.length ? (
              <div className={brand.panel}>
                {found.map((session) => {
                  const platform = PLATFORMS.find((entry) => entry.service === session.platform)
                  const on = keep.includes(session.platform)
                  return (
                    <label key={session.platform} className="flex cursor-pointer items-center gap-3.5 border-b border-[#EEF1F4] px-4 py-3.5 last:border-0 sm:px-5">
                      <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
                      <span className="flex-1"><span className="block font-bold">{platform?.label ?? session.platform}</span><span className="block text-sm font-medium text-[#5B6B7E]">Signed in on this computer</span></span>
                      <input type="checkbox" checked={on} onChange={() => setKeep((current) => on ? current.filter((name) => name !== session.platform) : [...current, session.platform])} className="size-5 accent-[#2A8CFF]" />
                    </label>
                  )
                })}
              </div>
            ) : <div className={brand.frame}><div className={cn(brand.inner, 'font-medium text-[#5B6B7E]')}>Nothing signed in on this computer yet. Sign in to X, LinkedIn or another site in Chrome, then <button type="button" onClick={browser.gather}><Marked>look again</Marked></button>.</div></div>}
        </div>
        <div className="mt-7 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => pickAccounts(keep)} className={brand.blue}>{keep.length ? <>Continue with {keep.length} {keep.length === 1 ? 'account' : 'accounts'} <FontAwesomeIcon icon={faArrowRight} className="size-4" /></> : 'Continue'}</button>
          <button type="button" onClick={() => choose('computer')} className="text-[15px] font-bold text-[#8796A8] hover:text-ink">Run log on my own computer instead</button>
        </div>
      </ConsoleLayout>
    )
  }

  return (
    <ConsoleLayout title="" subtitle="">
      <Stepper step={2} total={3} />
      <h1 className={HEADLINE}>Pick a <Scribble>plan</Scribble>.</h1>
      <p className={LEDE}>log runs in the cloud, so it works from your phone too.{wanted.length ? ` Your ${wanted.length === 1 ? 'account connects' : `${wanted.length} accounts connect`} right after.` : ''} Cancel any time.</p>
      {owner ? <>
        {planCards}
        {billing.data?.available === false ? <p className="mt-4 font-medium text-[#5B6B7E]">Cloud plans open soon.</p> : null}
        <div className="mt-7 flex flex-wrap gap-3"><button type="button" disabled={busy || !plan || billing.data?.available === false} onClick={checkout} className={brand.blue}>{busy ? 'Opening Stripe…' : plan ? <>Pay with Stripe <FontAwesomeIcon icon={faArrowRight} className="size-4" /></> : 'Pick a plan'}</button><button type="button" onClick={() => pickAccounts(null)} className={brand.white}>Back</button></div>
      </> : <p className="mt-7 font-medium text-[#5B6B7E]">Ask your team owner to pick a plan.</p>}
    </ConsoleLayout>
  )
}

export function StartPage() {
  return localConsole ? <LocalHome /> : <HostedHome />
}
