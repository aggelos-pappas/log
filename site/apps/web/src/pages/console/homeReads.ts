export type HomeRow = { who: string; at: string; text: string }
export type FirstRead = {
  service: string
  title: string
  tool: string
  shows: 'waiting' | 'recent'
  args: (account: string) => Record<string, unknown>
  rows?: (data: Record<string, unknown>) => HomeRow[]
}

type Said = { fromMe?: boolean; from?: string; text?: string; kind?: string | null } | null
type LinkedinChat = { people?: { name?: string }[]; lastActivityAt?: string | null; last?: Said }
type InstagramChat = { title?: string; group?: boolean; with?: string[]; lastActivity?: string | null; last?: Said }
type NamedChat = { name?: string | null; members?: string[] }

const RECENT = 5
const listOf = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : [])
const textOf = (said: Said | undefined) => said?.text || (said?.kind ? `(${said.kind})` : '')

const linkedinRows = (data: Record<string, unknown>): HomeRow[] =>
  listOf<LinkedinChat>(data.conversations)
    .filter((chat) => chat.last && !chat.last.fromMe)
    .map((chat) => ({ who: listOf<{ name?: string }>(chat.people).map((person) => person.name).filter(Boolean).join(', ') || chat.last?.from || 'Someone', at: chat.lastActivityAt ?? '', text: textOf(chat.last) }))

const instagramRows = (data: Record<string, unknown>): HomeRow[] =>
  listOf<InstagramChat>(data.threads)
    .filter((chat) => chat.last && !chat.last.fromMe)
    .map((chat) => ({ who: chat.group || !chat.with?.[0] ? chat.title || 'Someone' : `@${chat.with[0]}`, at: chat.lastActivity ?? '', text: textOf(chat.last) }))

const chatRows = (data: Record<string, unknown>): HomeRow[] =>
  listOf<NamedChat>(data.chats).slice(0, RECENT).map((chat) => ({ who: chat.name || listOf<string>(chat.members).join(', ') || 'Unnamed chat', at: '', text: '' }))

const X_READ: FirstRead = { service: 'x', title: 'X messages', tool: 'twitterDms', shows: 'waiting', args: (account) => ({ account, waiting: true, limit: 5 }) }

export const READ_TOOLS: Record<string, FirstRead> = {
  twitter: X_READ,
  x: X_READ,
  linkedin: { service: 'linkedin', title: 'LinkedIn inbox', tool: 'linkedinInbox', shows: 'waiting', args: (account) => ({ account, json: true }), rows: linkedinRows },
  instagram: { service: 'instagram', title: 'Instagram messages', tool: 'instagramDms', shows: 'waiting', args: (account) => ({ account, limit: 10, json: true }), rows: instagramRows },
  discord: { service: 'discord', title: 'Discord chats', tool: 'discordChats', shows: 'recent', args: (account) => ({ account, json: true }), rows: chatRows },
  slack: { service: 'slack', title: 'Slack chats', tool: 'slackChats', shows: 'recent', args: (account) => ({ account, limit: RECENT, json: true }), rows: chatRows },
}

function parsed(text: unknown): Record<string, unknown> | null {
  if (typeof text !== 'string' || !text.trimStart().startsWith('{')) return null
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return null
  }
}

export function jsonIn(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  if (entry.json && typeof entry.json === 'object') return entry.json as Record<string, unknown>
  const inner = jsonIn(entry.structuredContent)
  if (inner) return inner
  for (const text of [entry.stdout, ...listOf<{ text?: unknown }>(entry.content).map((part) => part?.text)]) {
    const data = parsed(text)
    if (data) return data
  }
  return null
}

const LEFTOVER = 'browserImport'

export function homeAccounts<T extends { platform: string; name: string; state: string }>(accounts: readonly T[], most = 4): { read: T[]; listed: T[] } {
  const own = accounts.filter((account) => account.name !== LEFTOVER)
  const read = own.filter((account) => READ_TOOLS[account.platform] && account.state !== 'loggedOut').slice(0, most)
  return { read, listed: own.filter((account) => !read.includes(account)) }
}
