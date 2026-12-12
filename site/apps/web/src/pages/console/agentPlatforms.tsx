import { BrandMark, type BrandMarkId } from '../../landing/BrandMark'
export type AgentPlatform = 'claudeCode' | 'codex' | 'claude' | 'grokBot' | 'hermes' | 'cursor' | 'openClaw' | 'openCode' | 'pi' | 'antigravity'

type AgentPlatformDefinition = {
  id: AgentPlatform
  label: string
  logo: string
  darkLogo?: string
  harness?: string
  mark?: BrandMarkId
  tileLogo?: string
  theme: 'dark' | 'light' | 'paper'
}

export const agentPlatforms: AgentPlatformDefinition[] = [
  { id: 'claudeCode', label: 'Claude Code', logo: 'claudeCode.svg', theme: 'dark', harness: 'claudeCode', mark: 'claude' },
  { id: 'codex', label: 'Codex', logo: 'chatgpt.svg', theme: 'light', harness: 'codex', mark: 'chatgpt' },
  { id: 'claude', label: 'Claude', logo: 'claude-desktop.svg', theme: 'paper', harness: 'claudeApp' },
  { id: 'grokBot', label: 'Grok Bot', logo: 'grokBot.svg', theme: 'light', harness: 'grok' },
  { id: 'hermes', label: 'Hermes Agent', logo: 'hermesAgent.png', theme: 'dark', harness: 'hermes', tileLogo: 'hermes.svg' },
  { id: 'cursor', label: 'Cursor', logo: 'cursor.svg', theme: 'light', harness: 'cursor' },
  { id: 'openClaw', label: 'OpenClaw', logo: 'openClaw.svg', theme: 'light' },
  { id: 'openCode', label: 'OpenCode', logo: 'openCode.svg', darkLogo: 'openCodeLight.svg', theme: 'dark', harness: 'opencode' },
  { id: 'pi', label: 'Pi', logo: 'pi.svg', theme: 'dark' },
  { id: 'antigravity', label: 'Antigravity', logo: 'antigravity.svg', theme: 'light', harness: 'antigravity' },
]

export function getAgentPlatform(platform: AgentPlatform) {
  return agentPlatforms.find((item) => item.id === platform) ?? agentPlatforms[0]
}

export function harnessPlatform(harness: string): AgentPlatformDefinition | null {
  return agentPlatforms.find((item) => item.harness === harness) ?? null
}

export function HarnessLogo({ harness, label }: { harness: string; label: string }) {
  const platform = harnessPlatform(harness)
  if (platform?.mark) return <BrandMark id={platform.mark} className="!size-full text-white" />
  if (platform?.tileLogo) return <img src={`/logos/tools/${platform.tileLogo}`} alt="" className="size-full object-contain brightness-0 invert" />
  if (platform?.darkLogo) return <img src={`/logos/tools/${platform.darkLogo}`} alt="" className="size-full object-contain" />
  return platform ? <img src={`/logos/tools/${platform.logo}`} alt="" className="size-full object-contain brightness-0 invert" /> : <span className="text-5xl font-black text-white">{label.slice(0, 1).toUpperCase()}</span>
}

export function HarnessTile({ harness, label }: { harness: string; label: string }) {
  const platform = harnessPlatform(harness)
  return <span aria-hidden="true" data-harness-tile={harness} className="flex size-10 shrink-0 items-center justify-center rounded-xl p-2 text-base font-bold text-white shadow-[0_3px_0_#1A5FC8]" style={{ background: 'radial-gradient(at 50% 0%, #4FA6FF 0%, #2A8CFF 55%, #1F78F0 100%)' }}>
    {platform ? <HarnessLogo harness={harness} label={label} /> : label.slice(0, 1).toUpperCase()}
  </span>
}

export function AgentPlatformLogo({ platform, className = '', dark = false }: { platform: AgentPlatform; className?: string; dark?: boolean }) {
  const selected = getAgentPlatform(platform)
  const logo = dark && selected.darkLogo ? selected.darkLogo : selected.logo
  return <img src={`/logos/tools/${logo}`} alt="" className={`${platform === 'openCode' ? 'h-5 w-4' : 'size-5'} shrink-0 object-contain ${className}`} />
}
