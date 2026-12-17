import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faCopy, faDesktop, faMobileScreen, faRotateRight, faSpinner } from '@fortawesome/free-solid-svg-icons'
import { Button, cn, Spinner, toast } from '@listeningkit/ui'
import { api, errorText, HOSTED_MCP_URL, useBilling, useSelectedTeam, useWorkspaces, type BillingView, type PairingView, type PlanView, type WorkspaceView } from '@/lib/controlApi'
import { localConsole } from '@/lib/consoleMode'
import { useErrorToast } from '@/lib/useErrorToast'
import { ConsoleLayout } from './ConsoleLayout'
import { PLATFORMS, type Platform } from './ConnectionsPage'
import { PlatformSignInDialog } from './PlatformSignInDialog'
import { loadConnections, type LocalConnection } from './connectionsData'
import type { ConsoleTarget } from './consoleClient'
import { loadLocalStart } from './startData'
import { readFirstResult, READ_TOOLS } from './firstResult'

const AGENT_SETUP = 'set up log — https://log.listeningkit.com/mcp'
const WHERE_KEY = 'logSetupWhere'
const SEEN_KEY = 'logFirstResultSeen'
const QUICK_PLATFORMS = ['x', 'discord', 'linkedin', 'instagram', 'slack', 'reddit']

type Where = 'cloud' | 'computer'
type StepState = 'done' | 'current' | 'next'

function remembered(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}

function remember(key: string, value: string | null) {
  try { if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value) } catch { return }
}

function CopyField({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(value) } catch { return }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="flex items-center gap-2 rounded-xl bg-[#F8F9FA] p-1.5 pl-3.5">
      <code className="min-w-0 flex-1 truncate font-sans text-sm text-ink">{value}</code>
      <button type="button" onClick={copy} aria-label={label ?? 'Copy'} className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-ink shadow-[0_1px_2px_rgba(13,42,76,0.12)] transition-colors hover:text-[#2A8CFF]">
        <FontAwesomeIcon icon={copied ? faCheck : faCopy} className="size-3" />
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

function Working({ children }: { children: ReactNode }) {
  return <p className="flex items-center gap-2.5 text-sm text-neutral-500"><FontAwesomeIcon icon={faSpinner} className="size-3.5 animate-spin text-[#2A8CFF] motion-reduce:animate-none" />{children}</p>
}

function planName(plan: string | null | undefined): string {
  return plan ? `${plan[0].toUpperCase()}${plan.slice(1)}` : ''
}

function Step({ n, title, state, summary, children }: { n: number; title: string; state: StepState; summary?: string; children?: ReactNode }) {
  return (
    <li className={cn('relative rounded-3xl p-5 sm:p-6', state === 'current' ? 'bg-[#F8F9FA]' : '')}>
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className={cn('flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium', state === 'done' ? 'bg-[#2A8CFF] text-white' : state === 'current' ? 'bg-ink text-white' : 'bg-[#EEF1F4] text-neutral-500')}>
          {state === 'done' ? <FontAwesomeIcon icon={faCheck} className="size-3" /> : n}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className={cn('text-[17px] font-medium tracking-[-0.3px]', state === 'next' ? 'text-neutral-500' : 'text-ink')}>{title}</h2>
          {state !== 'current' && summary ? <p className="mt-0.5 text-sm text-neutral-500">{summary}</p> : null}
          {state === 'current' ? <div className="mt-4">{children}</div> : null}
        </div>
      </div>
    </li>
  )
}

function Choice({ title, lede, note, onClick }: { title: string; lede: string; note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group flex w-full flex-col items-start rounded-2xl bg-white p-5 text-left shadow-[0_1px_2px_rgba(13,42,76,0.08)] ring-1 ring-[#EEF1F4] transition-shadow duration-150 hover:ring-[#2A8CFF]">
      <span className="text-[15px] font-medium text-ink">{title}</span>
      <span className="mt-1 text-sm leading-6 text-neutral-500">{lede}</span>
      <span className="mt-3 text-xs font-medium text-[#2B7FFF]">{note}</span>
    </button>
  )
}

export function PlanPicker({ plans, busy, onPick }: { plans: PlanView[]; busy: string | null; onPick: (plan: PlanView) => void }) {
  return (
    <div className="grid gap-3">
      {plans.map((plan) => (
        <div key={plan.id} className="flex items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-[#EEF1F4]">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium text-ink">{plan.name}</p>
            <p className="text-sm text-neutral-500">Up to {plan.accounts} accounts</p>
          </div>
          <p className="text-[15px] text-ink"><span className="font-medium">${plan.monthlyUsd}</span><span className="text-neutral-500"> /mo</span></p>
          <Button variant="blue" shadow="hard" disabled={busy !== null} onClick={() => onPick(plan)} className="h-10 rounded-xl px-4">{busy === plan.id ? 'Opening…' : 'Choose'}</Button>
        </div>
      ))}
      <p className="text-xs text-neutral-500">Paid securely with Stripe. Cancel any time from Billing.</p>
    </div>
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
  return (
    <ol className="space-y-5 text-sm text-neutral-500">
      <li>
        <p className="mb-2 text-ink">Install log</p>
        <CopyField value="curl -fsSL https://log.listeningkit.com/install.sh | sh" />
        <p className="mt-1.5 text-xs">On Windows: <code className="font-sans">irm https://log.listeningkit.com/install.ps1 | iex</code></p>
      </li>
      <li>
        <p className="mb-2 text-ink">Link it to this account</p>
        <CopyField value={`log runtime init --origin ${origin}`} />
      </li>
      <li>
        <p className="mb-2 text-ink">Paste the code it shows</p>
        <div className="flex gap-2">
          <input value={hash} onChange={(event) => setHash(event.target.value)} placeholder="64-character code" className="h-11 min-w-0 flex-1 rounded-xl bg-white px-3.5 text-sm text-ink outline-none ring-1 ring-[#EEF1F4] focus:ring-2 focus:ring-[#2A8CFF]" />
          <Button variant="blue" shadow="hard" disabled={busy || !/^[0-9a-fA-F]{64}$/.test(hash.trim())} onClick={pair} className="h-11 rounded-xl px-4">{busy ? 'Linking…' : 'Link'}</Button>
        </div>
      </li>
      {pairing ? (
        <li>
          <p className="mb-2 text-ink">Run these two, then keep it running</p>
          <div className="space-y-2">
            <CopyField value={`log runtime pair --token ${pairing.token}`} />
            <CopyField value="log runtime connect" />
          </div>
          <p className="mt-2 text-xs">This page moves on by itself once your computer connects.</p>
        </li>
      ) : null}
    </ol>
  )
}

function ConnectPicker({ onPick }: { onPick: (platform: Platform) => void }) {
  const [all, setAll] = useState(false)
  const shown = all ? PLATFORMS : PLATFORMS.filter((platform) => QUICK_PLATFORMS.includes(platform.service))
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((platform) => (
          <button key={platform.service} type="button" onClick={() => onPick(platform)} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left text-[15px] text-ink ring-1 ring-[#EEF1F4] transition-shadow duration-150 hover:ring-[#2A8CFF]">
            <FontAwesomeIcon icon={platform.icon} className="size-[18px]" />
            {platform.label}
          </button>
        ))}
      </div>
      {all ? null : <button type="button" onClick={() => setAll(true)} className="mt-3 text-sm text-[#2B7FFF] hover:underline">More platforms</button>}
      <p className="mt-3 text-xs text-neutral-500">Sign in once. Your login stays in your own workspace, never on this site.</p>
    </div>
  )
}

function FirstResult({ target, account, onDone }: { target: ConsoleTarget; account: LocalConnection; onDone?: () => void }) {
  const query = useQuery({
    queryKey: ['firstResult', target.kind === 'hosted' ? target.teamId : 'local', account.id],
    queryFn: () => readFirstResult(target, account),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  })
  const platform = PLATFORMS.find((entry) => READ_TOOLS[account.platform]?.service === entry.service)
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-[#EEF1F4]">
      <div className="flex items-center gap-3">
        {platform ? <FontAwesomeIcon icon={platform.icon} className="size-4 text-ink" /> : null}
        <p className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{READ_TOOLS[account.platform]?.title ?? 'Your account'} · {account.name}</p>
        <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Read again" className="flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F8F9FA] hover:text-ink disabled:opacity-50">
          <FontAwesomeIcon icon={faRotateRight} className={cn('size-3.5', query.isFetching ? 'animate-spin' : '')} />
        </button>
      </div>
      <div className="mt-4">
        {query.isLoading ? <Working>Reading your account…</Working>
          : query.isError ? <p className="text-sm text-neutral-500">{errorText(query.error)}</p>
          : query.data && query.data.lines.length ? (
            <ul className="divide-y divide-[#EEF1F4]">
              {query.data.lines.map((line, index) => <li key={index} className="py-2.5 text-sm leading-6 text-ink">{line}</li>)}
            </ul>
          ) : <p className="text-sm text-neutral-500">Nothing waiting on you right now.</p>}
      </div>
      {onDone && query.data ? <Button variant="ink" shadow="hard" onClick={onDone} className="mt-5 h-10 rounded-xl px-4">That’s it. Show me how to use it</Button> : null}
    </div>
  )
}

function UseIt() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl bg-white p-5 ring-1 ring-[#EEF1F4]">
        <p className="flex items-center gap-2 text-[15px] font-medium text-ink"><FontAwesomeIcon icon={faMobileScreen} className="size-4" />On your phone</p>
        <p className="mt-1.5 text-sm leading-6 text-neutral-500">In the Claude or ChatGPT app, add a connector with this link. Then just ask, like “who is waiting on a reply?”</p>
        <div className="mt-3"><CopyField value={HOSTED_MCP_URL} label="Copy connector link" /></div>
      </div>
      <div className="rounded-2xl bg-white p-5 ring-1 ring-[#EEF1F4]">
        <p className="flex items-center gap-2 text-[15px] font-medium text-ink"><FontAwesomeIcon icon={faDesktop} className="size-4" />On your computer</p>
        <p className="mt-1.5 text-sm leading-6 text-neutral-500">In Claude Code, Codex or Cursor, send this once. It signs your agent in.</p>
        <div className="mt-3"><CopyField value={AGENT_SETUP} label="Copy setup message" /></div>
      </div>
    </div>
  )
}

function LocalHome() {
  const query = useQuery({ queryKey: ['consoleStart'], queryFn: ({ signal }) => loadLocalStart(signal), retry: false, refetchOnWindowFocus: false })
  useErrorToast(query.isError, query.error, 'Could not read this machine.')
  const data = query.data
  return (
    <ConsoleLayout title="This machine" subtitle="log runs here. Your agent talks to it directly.">
      <div className="space-y-8">
        <div className="rounded-2xl bg-[#F8F9FA] p-5 text-sm">
          {data ? (
            <dl className="divide-y divide-[#EEF1F4]">
              {[['Accounts', String(data.accounts)], ['MCP', data.mcp.running ? 'Running' : 'Not running yet'], ['Last activity', data.lastEventAt ? new Date(data.lastEventAt).toLocaleString() : 'None yet']].map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2"><dt className="text-neutral-500">{label}</dt><dd className="text-ink">{value}</dd></div>)}
            </dl>
          ) : <Spinner className="min-h-0 py-4" label="Reading this machine" />}
        </div>
        <UseIt />
      </div>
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
  const [seenNow, setSeen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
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
  const firstAccount = accounts.find((account) => READ_TOOLS[account.platform]) ?? accounts[0] ?? null
  const chosen: Where | null = hosted || active ? 'cloud' : ready && selected ? 'computer' : where

  useEffect(() => {
    const sessionId = params.get('session')
    if (params.get('checkout') !== 'done' || !teamId) return
    setWhere('cloud')
    remember(WHERE_KEY, 'cloud')
    if (!sessionId) return
    api<BillingView>(`/teams/${teamId}/billing/confirm`, { method: 'POST', body: { sessionId } })
      .then((view) => { queryClient.setQueryData(['controlBilling', teamId], view); toast.success('Payment received. Your plan is on.') })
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

  async function checkout(plan: PlanView) {
    if (!teamId) return
    setBusy(plan.id)
    try {
      const answer = await api<{ url: string }>(`/teams/${teamId}/billing/checkout`, { method: 'POST', body: { plan: plan.id } })
      window.location.assign(answer.url)
    } catch (error) {
      toast.error(errorText(error))
      setBusy(null)
    }
  }

  function finish() {
    remember(SEEN_KEY, teamId)
    setSeen(true)
  }

  if (workspaces.isLoading || billing.isLoading) return <ConsoleLayout title="" subtitle=""><Spinner className="py-24" label="Loading" /></ConsoleLayout>

  const setupDone = ready && accounts.length > 0 && seen
  if (setupDone && target) {
    return (
      <ConsoleLayout title="Home" subtitle={hosted ? `Running in the cloud${billing.data?.plan ? ` · ${planName(billing.data.plan)} plan` : ''}` : 'Running on your computer'}>
        <div className="space-y-10">
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[17px] font-medium tracking-[-0.3px] text-ink">Waiting on you</h2>
              <Link to="/console/connections" className="text-sm text-[#2B7FFF] hover:underline">{accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}</Link>
            </div>
            <div className="space-y-3">
              {accounts.filter((account) => READ_TOOLS[account.platform]).slice(0, 3).map((account) => <FirstResult key={account.id} target={target} account={account} />)}
              {accounts.some((account) => READ_TOOLS[account.platform]) ? null : <p className="rounded-2xl bg-[#F8F9FA] p-5 text-sm text-neutral-500">Your agent can read and reply on these accounts. Ask it from your phone or computer.</p>}
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-[17px] font-medium tracking-[-0.3px] text-ink">Use it anywhere</h2>
            <UseIt />
          </section>
        </div>
        {signIn ? <PlatformSignInDialog platform={signIn} target={target} accounts={accounts} onClose={() => setSignIn(null)} onSignedIn={() => { setSignIn(null); void connections.refetch() }} /> : null}
      </ConsoleLayout>
    )
  }

  const plans = billing.data?.plans ?? []
  const steps: { title: string; summary?: string; state: StepState; body: ReactNode }[] = []
  steps.push({
    title: 'Choose where log runs',
    summary: chosen === 'cloud' ? 'In the cloud' : chosen === 'computer' ? 'On your computer' : undefined,
    state: chosen ? 'done' : 'current',
    body: (
      <div className="grid gap-3 sm:grid-cols-2">
        <Choice title="In the cloud" lede="Always on, even with your computer off. Works from your phone." note={plans.length ? `From $${Math.min(...plans.map((plan) => plan.monthlyUsd))}/month` : 'Monthly plan'} onClick={() => choose('cloud')} />
        <Choice title="On my computer" lede="Free. Runs while your computer is on. Needs a terminal." note="Free" onClick={() => choose('computer')} />
      </div>
    ),
  })
  if (chosen !== 'computer') {
    steps.push({
      title: 'Pick a plan',
      summary: active ? `${planName(billing.data?.plan)} plan, paid` : undefined,
      state: active ? 'done' : chosen === 'cloud' ? 'current' : 'next',
      body: owner ? (
        <div>
          {billing.data?.available === false ? <p className="mb-3 text-sm text-neutral-500">Cloud plans open soon.</p> : null}
          <PlanPicker plans={plans} busy={busy} onPick={checkout} />
          <button type="button" onClick={() => choose(null)} className="mt-4 text-sm text-neutral-500 hover:text-ink">Back</button>
        </div>
      ) : <p className="text-sm text-neutral-500">Ask the team owner to pick a plan.</p>,
    })
    steps.push({
      title: 'Start your cloud machine',
      summary: ready ? 'Running' : undefined,
      state: ready ? 'done' : active ? 'current' : 'next',
      body: selected?.status === 'incompatible' ? <p className="text-sm text-neutral-500">It did not start. We have been told and will fix it.</p> : <Working>Starting it for you. This takes about 30 seconds.</Working>,
    })
  } else {
    steps.push({
      title: 'Connect your computer',
      summary: ready ? 'Connected' : undefined,
      state: ready ? 'done' : 'current',
      body: teamId ? <div><ComputerSetup teamId={teamId} workspace={selected} /><button type="button" onClick={() => choose(null)} className="mt-5 text-sm text-neutral-500 hover:text-ink">Back</button></div> : null,
    })
  }
  steps.push({
    title: 'Connect an account',
    summary: accounts.length ? `${accounts.length} connected` : undefined,
    state: accounts.length ? 'done' : ready ? 'current' : 'next',
    body: <ConnectPicker onPick={setSignIn} />,
  })
  steps.push({
    title: 'See it work',
    state: ready && accounts.length ? 'current' : 'next',
    body: target && firstAccount ? <FirstResult target={target} account={firstAccount} onDone={finish} /> : null,
  })

  return (
    <ConsoleLayout title="Set up log" subtitle="A few steps, then your AI can read and reply on your accounts.">
      <ol className="-mx-5 space-y-1 sm:-mx-6">
        {steps.map((step, index) => <Step key={step.title} n={index + 1} title={step.title} summary={step.summary} state={step.state}>{step.body}</Step>)}
      </ol>
      {signIn && target ? <PlatformSignInDialog platform={signIn} target={target} accounts={accounts} onClose={() => setSignIn(null)} onSignedIn={() => { setSignIn(null); void connections.refetch() }} /> : null}
    </ConsoleLayout>
  )
}

export function StartPage() {
  return localConsole ? <LocalHome /> : <HostedHome />
}
