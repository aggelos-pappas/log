import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight, faCheck, faCopy, faRotateRight, faSpinner } from '@fortawesome/free-solid-svg-icons'
import { cn, Spinner, toast } from '@listeningkit/ui'
import { api, errorText, HOSTED_MCP_URL, useBilling, useSelectedTeam, useWorkspaces, type BillingView, type PairingView, type PlanView, type WorkspaceView } from '@/lib/controlApi'
import { localConsole } from '@/lib/consoleMode'
import { useErrorToast } from '@/lib/useErrorToast'
import { brand, ConsoleLayout, Marked, Scribble, SectionHeading } from './ConsoleLayout'
import { PLATFORMS, type Platform } from './ConnectionsPage'
import { PlatformSignInDialog } from './PlatformSignInDialog'
import { loadConnections, type LocalConnection } from './connectionsData'
import type { ConsoleTarget } from './consoleClient'
import { loadLocalStart } from './startData'
import { readFirstResult, READ_TOOLS, waitingPeople } from './firstResult'
import { ExtensionConnect } from './ExtensionConnect'

const AGENT_SETUP = 'set up log — https://log.listeningkit.com/mcp'
const WHERE_KEY = 'logSetupWhere'
const SEEN_KEY = 'logFirstResultSeen'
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

function ChoiceCard({ on, onClick, title, lede, note }: { on: boolean; onClick: () => void; title: string; lede: string; note: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('block w-full text-left transition-colors duration-150', on ? brand.frameOn : brand.frame)}>
      <span className={cn(brand.inner, 'block')}>
        <span className="block text-[22px] font-black tracking-[-0.4px] text-ink">{title}</span>
        <span className="mt-1.5 block text-base font-medium leading-6 text-[#5B6B7E]">{lede}</span>
        <span className="mt-3 block text-base font-bold text-[#2B7FFF]">{note}</span>
      </span>
    </button>
  )
}

function ComputerSetup({ teamId, workspace }: { teamId: string; workspace: WorkspaceView | null }) {
  const queryClient = useQueryClient()
  const [hash, setHash] = useState('')
  const [pairing, setPairing] = useState<PairingView | null>(null)
  const [busy, setBusy] = useState(false)
  const origin = typeof window === 'undefined' ? 'https://log.listeningkit.com' : window.location.origin
  async function pair() {
    setBusy(true)
    try {
      let target = workspace
      if (!target) {
        target = await api<WorkspaceView>(`/teams/${teamId}/workspaces`, { method: 'POST', body: { provider: 'ownCloud' } })
        await queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] })
      }
      setPairing(await api<PairingView>(`/teams/${teamId}/workspaces/${target.id}/pairings`, { method: 'POST', body: { challengeHash: hash.trim().toLowerCase() } }))
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  const row = 'text-lg font-black tracking-[-0.3px] text-ink'
  return (
    <ol className="space-y-7">
      <li>
        <p className={row}>1. Install log</p>
        <CopyField value="curl -fsSL https://log.listeningkit.com/install.sh | sh" />
        <p className="mt-2 text-sm font-medium text-[#8796A8]">On Windows: <code className="font-sans">irm https://log.listeningkit.com/install.ps1 | iex</code></p>
      </li>
      <li>
        <p className={row}>2. Link it to this account</p>
        <CopyField value={`log runtime init --origin ${origin}`} />
      </li>
      <li>
        <p className={row}>3. Paste the code it shows</p>
        <div className="mt-3 flex gap-2">
          <input value={hash} onChange={(event) => setHash(event.target.value)} placeholder="64-character code" className="h-12 min-w-0 flex-1 rounded-[14px] bg-[#F8F9FA] px-4 text-base font-medium text-ink outline-none focus:ring-2 focus:ring-[#2A8CFF]" />
          <button type="button" disabled={busy || !/^[0-9a-fA-F]{64}$/.test(hash.trim())} onClick={pair} className={brand.blue}>{busy ? 'Linking…' : 'Link'}</button>
        </div>
      </li>
      {pairing ? (
        <li>
          <p className={row}>4. Run these two and leave it running</p>
          <CopyField value={`log runtime pair --token ${pairing.token}`} />
          <CopyField value="log runtime connect" />
          <p className="mt-3"><Working>Waiting for your computer to connect</Working></p>
        </li>
      ) : null}
    </ol>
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
  const people = query.data ? waitingPeople(query.data.raw) : []
  return (
    <section className={brand.panel}>
      <div className="flex items-center gap-2.5 border-b border-[#EEF1F4] px-4 py-3.5 sm:px-5">
        <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
        <b className="min-w-0 flex-1 truncate text-base font-bold">{platform?.label ?? account.platform} · {account.name}</b>
        {query.data ? <span className="rounded-[10px] bg-[#EFF6FF] px-2.5 py-1 text-[13px] font-bold text-[#2B7FFF]">{people.length} waiting</span> : null}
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
        : <p className="px-5 py-5 text-base font-medium text-[#5B6B7E]">Nobody is waiting on you here.</p>}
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
  const [picked, setPicked] = useState<Where>('cloud')
  const [plan, setPlan] = useState<PlanView['id'] | null>(null)
  const [seenNow, setSeen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [signIn, setSignIn] = useState<Platform | null>(null)
  const starting = useRef(false)

  const seen = seenNow || (teamId !== null && remembered(SEEN_KEY) === teamId)
  const list = (workspaces.data ?? []).filter((workspace) => workspace.status !== 'revoked')
  const hosted = list.find((workspace) => workspace.provider === 'hosted') ?? null
  const selected = list.find((workspace) => workspace.selected) ?? hosted ?? list[0] ?? null
  const ready = selected?.status === 'ready'
  const active = billing.data?.status === 'active'
  const target: ConsoleTarget | null = ready && teamId ? { kind: 'hosted', teamId } : null
  const connections = useQuery({ queryKey: ['consoleConnections', teamId], queryFn: ({ signal }) => loadConnections(target!, signal), enabled: Boolean(target), retry: false, refetchInterval: (state) => (state.state.data?.accounts.length ? false : 5000) })
  const accounts = connections.data?.accounts ?? []
  const readable = accounts.filter((account) => READ_TOOLS[account.platform])
  const chosen: Where | null = hosted || active ? 'cloud' : ready && selected ? 'computer' : where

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
    if (!teamId || ready || !selected) return
    const timer = window.setInterval(() => queryClient.invalidateQueries({ queryKey: ['controlWorkspaces', teamId] }), 3000)
    return () => window.clearInterval(timer)
  }, [teamId, ready, selected, queryClient])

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

  function finish() {
    remember(SEEN_KEY, teamId)
    setSeen(true)
  }

  const dialog = signIn && target ? <PlatformSignInDialog platform={signIn} target={target} accounts={accounts} onClose={() => setSignIn(null)} onSignedIn={() => { setSignIn(null); void connections.refetch(); toast.success('Connected. Reading it now.') }} /> : null
  const back = <button type="button" onClick={() => choose(null)} className={brand.white}>Back</button>
  const total = 4

  if (workspaces.isLoading || billing.isLoading) return <ConsoleLayout title="" subtitle=""><Spinner className="py-24" label="Loading" /></ConsoleLayout>

  if (ready && accounts.length > 0 && seen && target) {
    const names = [...new Set(readable.map((account) => platformOf(account)?.label ?? account.platform))]
    return (
      <ConsoleLayout
        eyebrow={hosted ? `Running in the cloud${billing.data?.plan ? ` · ${planName(billing.data.plan)} plan` : ''}` : 'Running on your computer'}
        title={<>Who’s <Scribble>waiting</Scribble> on you.</>}
        subtitle={names.length ? <>log reads your {names.map((name, index) => <span key={name}>{index ? (index === names.length - 1 ? ' and ' : ', ') : ''}<Marked>{name}</Marked></span>)}. Answer them here, or ask your AI from your phone.</> : 'Ask your AI to read and reply on your accounts.'}
      >
        <div className="space-y-5">
          {readable.slice(0, 4).map((account) => <WaitingPanel key={account.id} target={target} account={account} />)}
          {readable.length ? null : <div className={brand.frame}><div className={cn(brand.inner, 'font-medium text-[#5B6B7E]')}>Your AI can use these accounts. <Link to="/console/connections"><Marked>See your accounts</Marked></Link></div></div>}
        </div>
        <UseIt />
        {dialog}
      </ConsoleLayout>
    )
  }

  if (!chosen) {
    const plans = billing.data?.plans ?? []
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={1} total={total} />
        <h1 className={HEADLINE}>Where should <Scribble>log</Scribble> run?</h1>
        <p className={LEDE}>Pick one. You can switch later.</p>
        <div className="mt-7 grid gap-3.5 sm:grid-cols-2">
          <ChoiceCard on={picked === 'cloud'} onClick={() => setPicked('cloud')} title="In the cloud" lede="On all day, even with your laptop shut. Works from your phone." note={plans.length ? `From $${Math.min(...plans.map((entry) => entry.monthlyUsd))} a month` : 'Monthly plan'} />
          <ChoiceCard on={picked === 'computer'} onClick={() => setPicked('computer')} title="On my computer" lede="Free. Runs while your computer is on. Needs a terminal." note="Free" />
        </div>
        <div className="mt-7"><button type="button" onClick={() => choose(picked)} className={brand.blue}>Continue <FontAwesomeIcon icon={faArrowRight} className="size-4" /></button></div>
      </ConsoleLayout>
    )
  }

  if (chosen === 'cloud' && !active) {
    const plans = billing.data?.plans ?? []
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={2} total={total} />
        <h1 className={HEADLINE}>Pick a <Scribble>plan</Scribble>.</h1>
        <p className={LEDE}>Every plan runs log in the cloud. Cancel any time.</p>
        {owner ? <>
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
          {billing.data?.available === false ? <p className="mt-4 font-medium text-[#5B6B7E]">Cloud plans open soon.</p> : null}
          <div className="mt-7 flex flex-wrap gap-3"><button type="button" disabled={busy || !plan || billing.data?.available === false} onClick={checkout} className={brand.blue}>{busy ? 'Opening Stripe…' : plan ? <>Pay with Stripe <FontAwesomeIcon icon={faArrowRight} className="size-4" /></> : 'Pick a plan'}</button>{back}</div>
        </> : <p className="mt-7 font-medium text-[#5B6B7E]">Ask your team owner to pick a plan.</p>}
      </ConsoleLayout>
    )
  }

  if (!ready) {
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={2} total={total} />
        {chosen === 'cloud' ? <>
          <h1 className={HEADLINE}>Starting your <Scribble>machine</Scribble>.</h1>
          <p className={LEDE}>{planName(billing.data?.plan)} plan, paid. This takes about a minute.</p>
          <div className="mt-7">{selected?.status === 'incompatible' ? <p className="font-medium text-[#5B6B7E]">It didn’t start. We’ve been told and we’re on it.</p> : <Working>Starting it for you</Working>}</div>
        </> : <>
          <h1 className={HEADLINE}>Connect your <Scribble>computer</Scribble>.</h1>
          <p className={cn(LEDE, 'mb-8')}>A few commands in a terminal. This page moves on when it connects.</p>
          {teamId ? <ComputerSetup teamId={teamId} workspace={selected} /> : null}
          <div className="mt-8">{back}</div>
        </>}
      </ConsoleLayout>
    )
  }

  if (!accounts.length) {
    return (
      <ConsoleLayout title="" subtitle="">
        <Stepper step={3} total={total} />
        <h1 className={HEADLINE}>Connect an <Scribble>account</Scribble>.</h1>
        <p className={LEDE}>Sign in once. Your login stays on your own machine, never on this site.</p>
        <div className="mt-7"><ExtensionConnect prompt target={target} onSignedIn={() => { void connections.refetch() }} /><PlatformTiles onPick={setSignIn} /></div>
        {dialog}
      </ConsoleLayout>
    )
  }

  const first = readable[0] ?? accounts[0]
  return (
    <ConsoleLayout title="" subtitle="">
      <Stepper step={4} total={total} />
      <h1 className={HEADLINE}>It <Scribble>works</Scribble>.</h1>
      <p className={LEDE}>log just read <Marked>{first.name}</Marked>. This is who is waiting on you.</p>
      <div className="mt-7">{READ_TOOLS[first.platform] && target ? <WaitingPanel target={target} account={first} /> : <div className={brand.frame}><div className={cn(brand.inner, 'font-medium text-[#5B6B7E]')}>{first.name} is connected.</div></div>}</div>
      <div className="mt-7"><button type="button" onClick={finish} className={brand.blue}>Show me how to use it <FontAwesomeIcon icon={faArrowRight} className="size-4" /></button></div>
    </ConsoleLayout>
  )
}

export function StartPage() {
  return localConsole ? <LocalHome /> : <HostedHome />
}
