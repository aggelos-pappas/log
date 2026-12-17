import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faDiscord, faFacebook, faInstagram, faLinkedin, faRedditAlien, faSlack, faTiktok, faXTwitter, faYoutube } from '@fortawesome/free-brands-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faPlug, faRotateRight } from '@fortawesome/free-solid-svg-icons'
import { Spinner, toast } from '@listeningkit/ui'
import { errorText } from '@/lib/controlApi'
import { localConsole } from '@/lib/consoleMode'
import { useErrorToast } from '@/lib/useErrorToast'
import { brand, ConsoleLayout, Marked, Scribble, SectionHeading } from './ConsoleLayout'
import { PlatformTiles } from './StartPage'
import { ExtensionConnect } from './ExtensionConnect'
import { cn } from '@listeningkit/ui'
import { AddKeyDialog, type KeyProvider } from './AddKeyDialog'
import type { ConnectionItem } from './ConnectionList'
import { PlatformSignInDialog } from './PlatformSignInDialog'
import { faFiverr, faGmail } from '@/lib/brandIcons'
import { BrowserCheckDialog } from './BrowserCheckDialog'
import { checkConnection, loadConnections, moveConnectionBrowser, openSignInLink, saveConnectionKeys, setConnectionBrowser, type LocalConnections } from './connectionsData'
import { targetKey } from './consoleClient'
import { useConsoleTarget } from './useConsoleTarget'
import { faTelegram } from '@/lib/brandIcons'

export type Platform = { service: string; label: string; icon: IconDefinition; summary: string }

export const PLATFORMS: Platform[] = [
  { service: 'x', label: 'X', icon: faXTwitter, summary: 'Read DMs, post, reply and follow from the account you sign in with.' },
  { service: 'discord', label: 'Discord', icon: faDiscord, summary: 'Read servers and DMs, reply, react and send in the account’s own session.' },
  { service: 'slack', label: 'Slack', icon: faSlack, summary: 'Read channels and DMs, reply and react in the workspaces the account is in.' },
  { service: 'instagram', label: 'Instagram', icon: faInstagram, summary: 'Read DM threads, reply with text or a photo, and watch them live.' },
  { service: 'reddit', label: 'Reddit', icon: faRedditAlien, summary: 'Read subreddits and posts, reply, vote and post from the account.' },
  { service: 'facebook', label: 'Facebook', icon: faFacebook, summary: 'Groups, Marketplace and the seller inbox, in the account’s own browser.' },
  { service: 'linkedin', label: 'LinkedIn', icon: faLinkedin, summary: 'Read the account’s LinkedIn session and keep its cookies.' },
  { service: 'tiktok', label: 'TikTok', icon: faTiktok, summary: 'Post and delete videos, search and read stats from the account.' },
  { service: 'youtube', label: 'YouTube', icon: faYoutube, summary: 'Publish and delete videos from the account’s channel.' },
  { service: 'fiverr', label: 'Fiverr', icon: faFiverr, summary: 'Keep the account’s Fiverr session and check it.' },
  { service: 'telegram', label: 'Telegram', icon: faTelegram, summary: 'Keep the account’s Telegram session and check it.' },
  { service: 'gmail', label: 'Gmail', icon: faGmail, summary: 'List, search and read email, reply, send and save drafts, and tidy the inbox.' },
]

type ExtensionProvider = { key: string; label: string; logo: string; meta: string; category: string }

const EXTENSION_PROVIDERS: ExtensionProvider[] = [
  { key: 'adsPower', label: 'AdsPower', logo: '/logos/adsPower.svg', meta: 'Browser profiles', category: 'Browser' },
  { key: 'typesafe', label: 'TypeSafe Jev', logo: '/logos/tools/typesafeDark.svg', meta: 'Jev · API key', category: 'System One & decision models' },
  { key: 'subq', label: 'Subquadratic Snap', logo: '/logos/stack/subq.svg', meta: 'Snap · API key', category: 'System One & decision models' },
  { key: 'memelord', label: 'MemeLord', logo: '/logos/memelord.png', meta: 'Memes and stickers', category: 'Media' },
  { key: 'fishAudio', label: 'Fish Audio', logo: '/logos/fishAudio.png', meta: 'API key', category: 'AI generation' },
  { key: 'inworld', label: 'Inworld', logo: '/logos/inworld.png', meta: 'API key', category: 'AI generation' },
  { key: 'jina', label: 'Jina', logo: '/logos/jina.png', meta: 'Embeddings and reranking', category: 'AI generation' },
  { key: 'assemblyAi', label: 'AssemblyAI', logo: '/logos/assemblyAi.ico', meta: 'Transcription', category: 'AI generation' },
  { key: 'parallel', label: 'Parallel', logo: '/logos/parallel.svg', meta: 'Search and research', category: 'Data' },
  { key: 'twoCaptcha', label: '2Captcha', logo: '/logos/twoCaptcha.png', meta: 'Captchas and proxies', category: 'Infrastructure' },
  { key: 'byteful', label: 'Byteful', logo: '/logos/byteful.svg', meta: 'Proxies', category: 'Infrastructure' },
  { key: 'treg', label: 'treg', logo: '/logos/treg.png', meta: 'API key and balance', category: 'Data' },
]

function installText(browser: { installed: boolean | null; version: string | null }): string {
  return browser.installed ? `Installed${browser.version ? ` ${browser.version}` : ''}` : browser.installed === false ? 'Not installed here' : "Can't tell"
}

const EXTENSION_GROUPS = ['Browser', 'System One & decision models', 'Media', 'AI generation', 'Data', 'Infrastructure'] as const

export function ConnectionsPage() {
  const queryClient = useQueryClient()
  const { target, workspaceState } = useConsoleTarget()
  const queryKey = ['consoleConnections', targetKey(target)]
  const [statusTime, setStatusTime] = useState(Date.now)
  const [checkingId, setCheckingId] = useState<string | null>(null)
  const [pickingId, setPickingId] = useState<string | null>(null)
  const [browserCheck, setBrowserCheck] = useState<{ accountId: string; autoSignIn: boolean } | null>(null)
  const browserCheckAccountId = browserCheck?.accountId ?? null
  const openBrowserCheck = (accountId: string, autoSignIn = false) => setBrowserCheck({ accountId, autoSignIn })
  const closeBrowserCheck = () => setBrowserCheck(null)
  const [signInPlatform, setSignInPlatform] = useState<Platform | null>(null)
  const [keyDialog, setKeyDialog] = useState<{ open: boolean; provider: KeyProvider | null }>({ open: false, provider: null })
  const connections = useQuery({ queryKey, queryFn: ({ signal }) => loadConnections(target!, signal), enabled: Boolean(target), retry: false, refetchOnWindowFocus: true, refetchInterval: (state) => state.state.data?.accounts.some((account) => account.lastCheck?.state === 'checking') ? 2000 : false })
  useErrorToast(connections.isError, connections.error, localConsole ? 'Local connections could not be read' : 'Your workspace’s connections could not be read')
  const connected = connections.data?.accounts ?? []
  const now = Math.max(statusTime, Date.now())
  const nextCooldown = Math.min(...connected.map((account) => account.lastCheck?.launchOutcome).filter((outcome) => outcome?.phase === 'launchCooldown' && outcome.retryAt && Date.parse(outcome.retryAt) > now).map((outcome) => Date.parse(outcome!.retryAt!)))
  const refetchConnections = connections.refetch
  useEffect(() => {
    if (!Number.isFinite(nextCooldown)) return
    const timer = window.setTimeout(() => { setStatusTime(Date.now()); void refetchConnections() }, Math.min(2147483647, Math.max(0, nextCooldown - Date.now()) + 100))
    return () => window.clearTimeout(timer)
  }, [nextCooldown, refetchConnections])
  const extensionStates = new Map(connections.data?.extensions.map((extension) => [extension.key, extension.state]) ?? [])
  const running = Boolean(target && connections.data)
  const browserCheckAccount = connected.find((account) => account.id === browserCheckAccountId)
  const keep = (data: LocalConnections) => queryClient.setQueryData(queryKey, data)
  const [searchParams, setSearchParams] = useSearchParams()
  const signInToken = searchParams.get('signIn')
  const openedLink = useRef<string | null>(null)
  useEffect(() => {
    if (!target || !signInToken || openedLink.current === signInToken) return
    openedLink.current = signInToken
    setSearchParams((params) => { params.delete('signIn'); return params }, { replace: true })
    openSignInLink(target, signInToken)
      .then((opened) => { keep(opened.connections); openBrowserCheck(opened.accountId) })
      .catch((error) => toast.error('The sign-in link could not be opened', errorText(error)))
  }, [target, signInToken])

  async function checkStatus(accountId: string) {
    if (checkingId || !target) return
    setCheckingId(accountId)
    try { keep(await checkConnection(target, accountId)) }
    catch (error) { toast.error('Status check not finished', errorText(error)) }
    finally { setCheckingId(null); void connections.refetch() }
  }

  async function pickBrowser(accountId: string, browser: string) {
    if (!target || pickingId) return
    setPickingId(accountId)
    try {
      const next = await setConnectionBrowser(target, accountId, browser)
      keep(next)
      toast.success('Browser saved', `It opens in ${next.browsers.find((item) => item.name === browser)?.label ?? browser} next time.`)
    } catch (error) { toast.error('Browser not saved', errorText(error)) }
    finally { setPickingId(null) }
  }

  async function moveBrowser(accountId: string, browser: string) {
    if (!target || pickingId) return
    setPickingId(accountId)
    try {
      const plan = await moveConnectionBrowser(target, accountId, browser, false)
      if (!window.confirm(`Move with its signed-in session, checked by the platform:\n${plan.text}`)) return
      const done = await moveConnectionBrowser(target, accountId, browser, true)
      keep(done.connections)
      if (done.ok) toast.success('Browser moved', done.text)
      else toast.error('Browser not moved', done.text)
    } catch (error) { toast.error('Browser not moved', errorText(error)) }
    finally { setPickingId(null) }
  }

  const browserOptions = connections.data?.browsers ?? []
  const accountItems: ConnectionItem[] = connected.map((account) => {
    const platform = PLATFORMS.find((item) => item.service === (account.platform === 'twitter' ? 'x' : account.platform))
    const nativeLabels: Partial<Record<typeof account.status, string>> = { deactivated: 'Deactivated', banned: 'Banned', dead: 'Unavailable', restricted: 'Restricted', checkpoint: 'Checkpoint', paused: 'Paused', limited: 'Limited', warming: 'Warming up', needsLogin: 'Sign-in required' }
    const accountStopped = ['deactivated', 'banned', 'dead', 'restricted', 'checkpoint'].includes(account.status)
    const needsAttention = ['checkpoint', 'restricted', 'shadowSuspect', 'accountWarning'].includes(account.state)
    const pending = checkingId === account.id || account.lastCheck?.state === 'checking'
    const launch = account.lastCheck?.launchOutcome
    const launchCurrent = Boolean(account.lastCheck && (!account.checkedAt || Date.parse(account.lastCheck.checkedAt) >= Date.parse(account.checkedAt)))
    const cooldown = Boolean(launchCurrent && launch?.phase === 'launchCooldown' && launch.code === 'launchTooSoon' && launch.retryAt && Date.parse(launch.retryAt) > now)
    const stopped = Boolean(launch?.phase !== 'launchCooldown' && account.lastCheck && account.lastCheck.state === 'stopped' && (!account.checkedAt || Date.parse(account.checkedAt) <= Date.parse(account.lastCheck.checkedAt)))
    const browserVerified = account.platform === 'facebook' && account.lastCheck?.state === 'signedIn' && (!account.checkedAt || Date.parse(account.lastCheck.checkedAt) >= Date.parse(account.checkedAt))
    const browserCheckRequired = account.platform === 'facebook' && !browserVerified
    const status = accountStopped ? nativeLabels[account.status]! : account.state === 'restricted' ? 'Restricted' : account.state === 'checkpoint' ? 'Checkpoint' : needsAttention ? 'Needs attention' : pending ? 'Checking…' : cooldown ? 'Cooling down' : stopped ? 'Check stopped' : nativeLabels[account.status] ? nativeLabels[account.status]! : browserCheckRequired ? 'Browser check required' : browserVerified ? 'Signed in' : account.state === 'loggedIn' ? 'Signed in' : account.state === 'loggedOut' ? 'Signed out' : 'Not checked'
    const tone = needsAttention || accountStopped ? 'error' : status === 'Cooling down' ? 'warning' : stopped || (!browserCheckRequired && account.state === 'loggedOut') ? 'error' : !browserCheckRequired && (account.state === 'loggedIn' || browserVerified) && !pending ? 'active' : 'neutral'
    const reviewBrowserCheck = account.platform === 'facebook'
    const hasBrowser = account.platform !== 'twitter'
    const checkNote = status === 'Cooling down' && launch?.retryAt ? `Available at ${new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }).format(new Date(launch.retryAt))}` : !browserCheckRequired && account.lastCheck?.state === 'unknown' ? 'The last check got no answer' : null
    return {
      governor: account.governor, id: account.id, name: account.name, subtitle: platform?.label ?? account.platform, status, tone,
      icon: <FontAwesomeIcon icon={platform?.icon ?? faPlug} className="size-7" />,
      browser: hasBrowser ? { value: account.browser, options: browserOptions, disabled: !running || pickingId !== null, onChange: (browser: string) => void pickBrowser(account.id, browser), onMove: (browser: string) => void moveBrowser(account.id, browser) } : undefined,
      homeCountry: account.homeCountry, proxyProvider: account.proxyProvider, checkedAt: browserVerified ? account.lastCheck!.checkedAt : account.checkedAt, checkNote,
      search: `${account.name} ${platform?.label ?? account.platform} ${status}`,
      action: {
        kind: reviewBrowserCheck ? 'browserCheck' : 'sessionCheck',
        label: reviewBrowserCheck ? 'Browser check' : pending ? 'Checking…' : 'Check status', accessibleLabel: `${reviewBrowserCheck ? 'Browser check' : 'Check status'} for ${account.name} on ${platform?.label ?? account.platform}`,
        disabled: !reviewBrowserCheck && (Boolean(checkingId) || pending || stopped || needsAttention || account.status === 'deactivated' || browserCheckRequired),
        reason: account.status === 'deactivated' ? 'This account is deactivated' : stopped || needsAttention ? 'Resolve the recorded stop in Log before checking again' : pending ? 'A status check is running' : checkingId ? 'Another account check is running' : 'Check the saved session through Log',
        pending, onClick: () => { if (reviewBrowserCheck) openBrowserCheck(account.id); else void checkStatus(account.id) },
      },
      browserAction: hasBrowser && !reviewBrowserCheck ? {
        kind: 'browserCheck', label: 'Browser check', accessibleLabel: `Browser check for ${account.name} on ${platform?.label ?? account.platform}`,
        disabled: accountStopped, reason: accountStopped ? 'Resolve the recorded stop in Log before opening its browser' : 'Open the account’s own browser and sign in there',
        pending: false, onClick: () => openBrowserCheck(account.id),
      } : undefined,
    }
  })
  const where = localConsole ? 'locally' : 'in your workspace'

  const dot: Record<string, string> = { active: 'bg-emerald-500', error: 'bg-red-500', warning: 'bg-amber-500', neutral: 'bg-[#C9D2DD]' }
  const signedIn = accountItems.filter((item) => item.tone === 'active').length

  return <ConsoleLayout eyebrow={connected.length ? `${connected.length} connected` : 'Accounts'} title={<>Your <Scribble>accounts</Scribble>.</>} subtitle="The accounts your AI can read and reply on.">
    {!target ? <div className={brand.frame}><div className={cn(brand.inner, 'font-medium text-[#5B6B7E]')}>{workspaceState === 'offline' ? 'Your machine is offline. Your accounts show again when it reconnects.' : <>Finish setting up on <Link to="/console/start"><Marked>Home</Marked></Link> to add accounts.</>}</div></div> : null}
    <ExtensionConnect prompt={Boolean(target)} target={target} onSignedIn={(answer) => keep(answer.connections)} />
    {target ? <section className="mb-14">
      {connections.isLoading ? <Spinner className="min-h-0 py-10" label="Asking your machine" />
        : connections.isError ? <button type="button" onClick={() => connections.refetch()} className={brand.white}>Try again</button>
        : accountItems.length ? <div className={brand.panel}>
          <div className="flex items-center gap-2.5 border-b border-[#EEF1F4] px-4 py-3.5 sm:px-5">
            <b className="flex-1 text-base font-bold">{signedIn} of {accountItems.length} signed in</b>
            <button type="button" onClick={() => connections.refetch()} disabled={connections.isFetching} aria-label="Refresh" className="flex size-8 items-center justify-center rounded-[10px] text-[#8796A8] hover:bg-[#F8F9FA] hover:text-ink disabled:opacity-50"><FontAwesomeIcon icon={faRotateRight} className={`size-3.5 ${connections.isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`} /></button>
          </div>
          {accountItems.map((item) => <div key={item.id} className="flex items-center gap-3.5 border-b border-[#EEF1F4] px-4 py-3.5 last:border-0 sm:px-5">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-ink text-white [&_svg]:!size-[18px]">{item.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{item.name}</span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-[#5B6B7E]"><i aria-hidden="true" className={`size-2 rounded-full ${dot[item.tone] ?? dot.neutral}`} />{item.subtitle} · {item.status}</span>
            </span>
            {item.browserAction ? <button type="button" onClick={item.browserAction.onClick} disabled={item.browserAction.disabled} title={item.browserAction.reason} className={cn(brand.white, 'hidden sm:inline-flex')}>{item.browserAction.label}</button> : null}
            <button type="button" onClick={item.action.onClick} disabled={item.action.disabled} title={item.action.reason} aria-label={item.action.accessibleLabel} className={brand.white}>{item.action.label}</button>
          </div>)}
        </div>
        : <div className={brand.frame}><div className={cn(brand.inner, 'font-medium text-[#5B6B7E]')}>No accounts yet. Add one below.</div></div>}
    </section> : null}
    <section>
      <SectionHeading title="Add an account" />
      <PlatformTiles all disabled={!running} onPick={setSignInPlatform} />
    </section>
    <details className="group mt-14">
      <summary className="cursor-pointer list-none text-[15px] font-bold text-ink/40 hover:text-ink [&::-webkit-details-marker]:hidden">Advanced: browsers and API keys{connections.data ? ` · ${connections.data.extensions.filter((extension) => extension.state === 'configured').length} set ${where}` : ''} →</summary>
      <div className="mt-5 space-y-6">{EXTENSION_GROUPS.map((category) => {
        const providers = EXTENSION_PROVIDERS.filter((provider) => provider.category === category)
        const browsers = category === 'Browser' ? browserOptions.filter((browser) => !providers.some((provider) => provider.key === browser.name)) : []
        const row = 'flex items-center gap-3 border-b border-[#EEF1F4] px-4 py-3 last:border-0'
        return <div key={category}><p className="mb-2 text-[15px] font-bold text-ink/40">{category}</p><div className={brand.panel}>
          {browsers.map((browser) => <div key={browser.name} data-browser-entry={browser.name} data-browser-installed={String(browser.installed)} className={row}>{browser.logo ? <img src={browser.logo} alt="" className="size-8 rounded-[10px] object-contain" /> : null}<span className="min-w-0 flex-1"><span className="block truncate font-bold">{browser.label}</span><span className="block truncate text-sm font-medium text-[#5B6B7E]">{installText(browser)}</span></span><button type="button" onClick={() => setKeyDialog({ open: true, provider: { key: browser.name, label: browser.label, logo: browser.logo ?? '', meta: 'Browser' } })} className={brand.white}>Manage</button></div>)}
          {providers.map((provider) => { const browser = browserOptions.find((option) => option.name === provider.key); const state = extensionStates.get(provider.key); return <div key={provider.key} data-browser-entry={browser ? browser.name : undefined} data-browser-installed={browser ? String(browser.installed) : undefined} className={row}><img src={provider.logo} alt="" className="size-8 rounded-[10px] object-contain" /><span className="min-w-0 flex-1"><span className="block truncate font-bold">{provider.label}</span><span className="block truncate text-sm font-medium text-[#5B6B7E]">{state === 'configured' ? 'Set' : state === 'unavailable' ? 'Unavailable' : provider.meta}</span></span><button type="button" disabled={!running} onClick={() => setKeyDialog({ open: true, provider })} className={brand.white}>{state === 'configured' ? 'Manage' : browser ? 'Set up' : 'Add key'}</button></div> })}
        </div></div>
      })}</div>
    </details>
    {browserCheckAccount && target ? <BrowserCheckDialog key={browserCheckAccount.id} account={browserCheckAccount} target={target} autoSignIn={browserCheck?.autoSignIn === true} onClose={() => { closeBrowserCheck(); void connections.refetch() }} onResolved={() => { closeBrowserCheck(); void connections.refetch() }} onConfigureProvider={() => { closeBrowserCheck(); setKeyDialog({ open: true, provider: EXTENSION_PROVIDERS.find((item) => item.key === 'adsPower')! }) }} /> : null}
    {signInPlatform ? <PlatformSignInDialog key={signInPlatform.service} platform={signInPlatform} target={target} accounts={connected} onClose={() => setSignInPlatform(null)} onSignedIn={(answer) => { keep(answer.connections); setSignInPlatform(null); if (answer.next === 'browserCheck') openBrowserCheck(answer.accountId, true) }} /> : null}
    <AddKeyDialog open={keyDialog.open} provider={keyDialog.provider} providers={EXTENSION_PROVIDERS} credentials={connections.data?.extensions ?? []} browsers={browserOptions} target={target} onSave={running && target ? async (provider, values) => { keep(await saveConnectionKeys(target, provider, values)) } : undefined} onClose={() => setKeyDialog({ open: false, provider: null })} />
  </ConsoleLayout>
}
