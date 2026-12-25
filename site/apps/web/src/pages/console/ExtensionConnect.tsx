import { useCallback, useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faDesktop, faDownload } from '@fortawesome/free-solid-svg-icons'
import { cn, toast } from '@listeningkit/ui'
import { errorText } from '@/lib/controlApi'
import { brand } from './ConsoleLayout'
import { PLATFORMS } from './ConnectionsPage'
import { signInAccount, type BrowserIdentity, type SignInAnswer } from './connectionsData'
import type { ConsoleTarget } from './consoleClient'

export type HandedSession = { platform: string; cookies: string }

const HANDED_PLATFORMS = ['x', 'linkedin', 'slack', 'youtube', 'instagram', 'reddit', 'tiktok']

export function handedSessions(data: unknown): HandedSession[] {
  if (!data || typeof data !== 'object') return []
  const entry = data as Record<string, unknown>
  if (entry.source !== 'logConnectExtension' || !Array.isArray(entry.sessions)) return []
  const sessions: HandedSession[] = []
  for (const item of entry.sessions.slice(0, HANDED_PLATFORMS.length)) {
    if (!item || typeof item !== 'object') continue
    const { platform, cookies } = item as Record<string, unknown>
    if (typeof platform !== 'string' || !HANDED_PLATFORMS.includes(platform) || !Array.isArray(cookies) || !cookies.length) continue
    if (sessions.some((session) => session.platform === platform)) continue
    sessions.push({ platform, cookies: JSON.stringify(cookies) })
  }
  return sessions
}

type UaBrand = { brand: string; version: string }
type UaData = { brands?: UaBrand[]; mobile?: boolean; platform?: string }
type BrowserNavigator = { userAgent: string; languages?: readonly string[]; userAgentData?: UaData }

export function browserIdentity(nav: BrowserNavigator | undefined = typeof navigator === 'undefined' ? undefined : navigator as unknown as BrowserNavigator): BrowserIdentity | undefined {
  if (!nav?.userAgent) return undefined
  const identity: BrowserIdentity = { userAgent: nav.userAgent }
  const data = nav.userAgentData
  if (data?.brands?.length) identity.secChUa = data.brands.map((entry) => `"${entry.brand}";v="${entry.version}"`).join(', ')
  if (data && typeof data.mobile === 'boolean') identity.secChUaMobile = data.mobile ? '?1' : '?0'
  if (data?.platform) identity.secChUaPlatform = `"${data.platform}"`
  const languages = (nav.languages ?? []).slice(0, 5)
  if (languages.length) identity.acceptLanguage = languages.map((language, index) => index === 0 ? language : `${language};q=${(1 - index / 10).toFixed(1)}`).join(',')
  return identity
}

export const EXTENSION_ZIP = '/extension/logConnect.zip'

export function useBrowserSessions() {
  const [present, setPresent] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.logExtension === '1')
  const [sessions, setSessions] = useState<HandedSession[] | null>(null)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return
      const data = event.data as Record<string, unknown> | null
      if (!data || data.source !== 'logConnectExtension') return
      setPresent(true)
      if (data.type === 'ready') return
      setAsking(false)
      setSessions(handedSessions(data))
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])
  const gather = useCallback(() => {
    setAsking(true)
    window.postMessage({ source: 'logConsole', type: 'gather' }, window.location.origin)
    window.setTimeout(() => setAsking(false), 15000)
  }, [])
  useEffect(() => { if (present && sessions === null && !asking) gather() }, [present, sessions, asking, gather])
  return { present, sessions, asking, gather }
}

function extensionPresent(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.logExtension === '1'
}

function onPhone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse) and (max-width: 768px)').matches
}

export function ExtensionConnect({ target, onSignedIn, prompt = false }: { target: ConsoleTarget | null; onSignedIn: (answer: SignInAnswer) => void; prompt?: boolean }) {
  const [sessions, setSessions] = useState<HandedSession[] | null>(null)
  const [present, setPresent] = useState(extensionPresent)
  const [asking, setAsking] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<Record<string, string>>({})
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return
      const data = event.data as Record<string, unknown> | null
      if (!data || data.source !== 'logConnectExtension') return
      setPresent(true)
      if (data.type === 'ready') return
      setAsking(false)
      setSessions(handedSessions(data))
      setDone({})
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [])
  function gather() {
    setAsking(true)
    window.postMessage({ source: 'logConsole', type: 'gather' }, window.location.origin)
    window.setTimeout(() => setAsking(false), 15000)
  }

  async function connectAll() {
    for (const session of sessions ?? []) if (!done[session.platform]) await connect(session)
  }

  if (!sessions) {
    if (!prompt || onPhone()) return null
    return (
      <section className={cn(brand.frameOn, 'mb-7')}>
        <div className={cn(brand.inner, 'flex flex-wrap items-center gap-4')}>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-[#2B7FFF]"><FontAwesomeIcon icon={faDesktop} className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-black tracking-[-0.3px]">Use the accounts already signed in on this computer</p>
            <p className="font-medium text-[#5B6B7E]">{present ? 'log copies them to your machine once. After that it works without this computer.' : installing ? 'Unzip it, open chrome://extensions, turn on Developer mode, choose Load unpacked and pick the folder. Then come back here.' : 'Add the log extension to Chrome. It lets this page use your logins, and only when you ask.'}</p>
          </div>
          {present ? <button type="button" disabled={asking || !target} onClick={gather} className={brand.blue}>{asking ? 'Looking…' : 'Use them'}</button>
            : <a href={EXTENSION_ZIP} download onClick={() => setInstalling(true)} className={brand.blue}><FontAwesomeIcon icon={faDownload} className="size-4" />Get the extension</a>}
        </div>
      </section>
    )
  }

  async function connect(session: HandedSession) {
    if (!target) return
    setBusy(session.platform)
    const label = PLATFORMS.find((entry) => entry.service === session.platform)?.label ?? session.platform
    try {
      const answer = await signInAccount(target, { platform: session.platform, method: 'cookies', account: 'browser', cookies: session.cookies, source: 'browser', browser: browserIdentity() })
      if (!answer.signedIn) { toast.error(`${label}: ${answer.detail || 'That session wasn’t accepted.'}`); return }
      setDone((current) => ({ ...current, [session.platform]: answer.detail.replace(/ is connected$/, '') }))
      toast.success(`${label}: ${answer.detail || 'Connected.'}`)
      onSignedIn(answer)
    } catch (error) {
      toast.error(`${label}: ${errorText(error)}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className={cn(brand.panel, 'mb-7')}>
      <div className="flex items-center gap-2.5 border-b border-[#EEF1F4] px-4 py-3.5 sm:px-5">
        <b className="flex-1 text-base font-bold">{sessions.length ? 'Signed in on this computer' : 'Nothing signed in on this computer'}</b>
        {sessions.filter((session) => !done[session.platform]).length > 1 ? <button type="button" disabled={busy !== null || !target} onClick={connectAll} className={brand.ink}>Connect all</button> : null}
        <button type="button" onClick={() => setSessions(null)} className="text-sm font-bold text-[#8796A8] hover:text-ink">Close</button>
      </div>
      {sessions.length ? sessions.map((session) => {
        const platform = PLATFORMS.find((entry) => entry.service === session.platform)
        const connected = done[session.platform]
        return (
          <div key={session.platform} className="flex items-center gap-3.5 border-b border-[#EEF1F4] px-4 py-3.5 last:border-0 sm:px-5">
            <span className={brand.tileIcon}>{platform ? <FontAwesomeIcon icon={platform.icon} className="size-4" /> : null}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{platform?.label ?? session.platform}</span>
              <span className="block text-sm font-medium text-[#5B6B7E]">{connected ? `Connected as ${connected}` : 'Signed in here. Connect it in one tap.'}</span>
            </span>
            {connected ? <span className="flex size-9 items-center justify-center rounded-[12px] bg-[#EFF6FF] text-[#2B7FFF]"><FontAwesomeIcon icon={faCheck} className="size-4" /></span>
              : <button type="button" disabled={busy !== null || !target} onClick={() => connect(session)} className={brand.ink}>{busy === session.platform ? 'Connecting…' : 'Connect'}</button>}
          </div>
        )
      }) : <p className="px-5 py-4 font-medium text-[#5B6B7E]">Sign in to X, LinkedIn, Instagram or another site in this browser, then click the log extension again.</p>}
    </section>
  )
}
