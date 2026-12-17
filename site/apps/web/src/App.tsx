import { SubscriptionPage } from './pages/console/SubscriptionPage'
import { useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastProvider } from '@listeningkit/ui'
import { LandingPage } from './landing/LandingPage'
import { UseCasesPage } from './landing/useCases/UseCasesPage'
import { ReaLooksmaxxingPage } from './landing/useCases/ReaLooksmaxxingPage'
import { XreacherAlternativePage } from './landing/devlog/XreacherAlternativePage'
import { DevlogIndexPage } from './landing/devlog/DevlogIndexPage'
import { ShareCardPage } from './landing/shareCard/ShareCardPage'
import { McpPage } from './landing/mcp/McpPage'
import { McpPromo } from './landing/mcp/McpPromo'
import { ApplyPage } from './landing/apply/ApplyPage'
import Dither from './components/Dither'
import { AuthPage } from './pages/auth/AuthPage'
import { SsoCallbackPage } from './pages/auth/SsoCallbackPage'
import { ConnectionsPage } from './pages/console/ConnectionsPage'
import { StartPage } from './pages/console/StartPage'
import { LinkPage } from './pages/console/LinkPage'
import { UsagePage } from './pages/console/UsagePage'
import { PlatformsPage } from './pages/console/PlatformsPage'
import { PlatformSchemaPage } from './pages/console/PlatformSchemaPage'
import { EventsPage } from './pages/console/EventsPage'
import { ConsolePlaceholderPage } from './pages/console/ConsolePlaceholderPage'
import { TeamsPage } from './pages/console/TeamsPage'
import { SettingsPage } from './pages/console/SettingsPage'
import { McpConsolePage } from './pages/console/McpConsolePage'
import { StaticDocsRedirect } from './components/StaticDocsRedirect'
import { LocalNoTeamPage } from './pages/console/LocalNoTeamPage'
import { localConsole } from './lib/consoleMode'

const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000
    }
  }
})

function HealthPage() {
  return (
    <div className="min-h-screen bg-surface-primary p-8 text-text-primary">
      <p className="text-sm text-text-secondary">ok — router + query client wired.</p>
      <Link to="/" className="text-brand-600 underline">
        Back to the landing page
      </Link>
    </div>
  )
}

// Vercel Analytics only actually reports when the page is served from Vercel's own infrastructure
// (it calls Vercel's own /_vercel/insights endpoint); on any other host it is a harmless no-op,
// so this only renders it where it can do something, to avoid an inert script everywhere else.
const VERCEL_ANALYTICS_DOMAIN = 'log.listeningkit.com'

function SitePromo() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/console') || pathname === '/teams' || pathname === '/apply') return null
  return <McpPromo />
}

function ConsoleBackdrop() {
  const { pathname } = useLocation()
  if (!pathname.startsWith('/console')) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0" style={{ zIndex: 0 }}>
      <div className="absolute inset-0">
        <Dither
          waveColor={[0.7, 0.88, 1]}
          backgroundColor={[0.165, 0.55, 1]}
          colorNum={4}
          pixelSize={3}
          waveAmplitude={0.2}
          waveFrequency={3}
          waveSpeed={0.035}
          enableMouseInteraction={false}
        />
      </div>
      <div className="absolute inset-0 bg-white/[0.88]" />
    </div>
  )
}

export function App() {
  const [queryClient] = useState(createQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      {window.location.hostname === VERCEL_ANALYTICS_DOMAIN ? <Analytics /> : null}
      <ToastProvider>
        <Router>
          <ConsoleBackdrop />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/twitter" element={<UseCasesPage key="twitter" platform="twitter" />} />
            <Route path="/discord" element={<UseCasesPage key="discord" platform="discord" />} />
            <Route path="/slack" element={<UseCasesPage key="slack" platform="slack" />} />
            <Route path="/instagram" element={<UseCasesPage key="instagram" platform="instagram" />} />
            <Route path="/reddit" element={<UseCasesPage key="reddit" platform="reddit" />} />
            <Route path="/cursor" element={<UseCasesPage key="cursor" platform="cursor" />} />
            <Route path="/claude" element={<UseCasesPage key="claude" platform="claude" />} />
            <Route path="/chatgpt" element={<UseCasesPage key="chatgpt" platform="chatgpt" />} />
            <Route path="/hermes" element={<UseCasesPage key="hermes" platform="hermes" />} />
            <Route path="/grok" element={<UseCasesPage key="grok" platform="grok" />} />
            <Route path="/antigravity" element={<UseCasesPage key="antigravity" platform="antigravity" />} />
            <Route path="/mcp" element={<McpPage />} />
            <Route path="/apply" element={<ApplyPage />} />
            <Route path="/rea-looksmaxxing" element={<ReaLooksmaxxingPage />} />
            <Route path="/devlog" element={<DevlogIndexPage />} />
            <Route path="/devlog/xreacher-alternative" element={<XreacherAlternativePage />} />
            <Route path="/docs" element={<StaticDocsRedirect />} />
            <Route path="/docs/*" element={<StaticDocsRedirect />} />
            <Route path="/shareCard/:slug" element={<ShareCardPage />} />
            <Route path="/sign-in" element={localConsole ? <Navigate to="/console/start" replace /> : <AuthPage key="signIn" mode="signIn" />} />
            <Route path="/sign-up" element={localConsole ? <Navigate to="/console/start" replace /> : <AuthPage key="signUp" mode="signIn" />} />
            <Route path="/verify" element={localConsole ? <Navigate to="/console/start" replace /> : <AuthPage key="verify" mode="verify" />} />
            <Route path="/sso-callback" element={localConsole ? <Navigate to="/console/start" replace /> : <SsoCallbackPage />} />
            <Route path="/console" element={<Navigate to="/console/start" replace />} />
            <Route path="/console/start" element={<StartPage />} />
            <Route path="/console/link" element={localConsole ? <Navigate to="/console/start" replace /> : <LinkPage />} />
            <Route path="/console/connections" element={<ConnectionsPage />} />
            <Route path="/console/accounts" element={<Navigate to="/console/connections" replace />} />
            <Route path="/console/settings" element={<SettingsPage />} />
            <Route path="/console/mcp" element={<McpConsolePage />} />
            <Route path="/console/platforms" element={<PlatformsPage />} />
            <Route path="/console/platforms/:platform" element={<PlatformSchemaPage />} />
            <Route path="/console/usage" element={<UsagePage />} />
            <Route path="/console/events" element={<EventsPage />} />
            <Route path="/console/analytics" element={<ConsolePlaceholderPage title="Analytics" subtitle="Private metrics read from the live workspace, shown with their provenance and unavailable while it is offline." />} />
            <Route path="/console/subscription" element={localConsole ? <LocalNoTeamPage title="Subscription" /> : <SubscriptionPage />} />
            <Route path="/teams" element={<TeamsPage />} />
            <Route path="/login" element={<Navigate to="/sign-in" replace />} />
            <Route path="/health" element={<HealthPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <SitePromo />
        </Router>
      </ToastProvider>
    </QueryClientProvider>
  )
}


