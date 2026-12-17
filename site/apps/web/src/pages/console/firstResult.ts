import { api, ControlError } from '@/lib/controlApi'
import type { LocalConnection } from './connectionsData'
import type { ConsoleTarget } from './consoleClient'

export type FirstRead = { service: string; title: string; tool: string; args: (account: string) => Record<string, unknown> }
export type FirstResult = { lines: string[] }
type OperationAnswer = { operationId: string; state: string; result?: unknown; error?: { code?: string; message?: string } | null }

const X_READ: FirstRead = { service: 'x', title: 'X messages', tool: 'twitterDms', args: (account) => ({ account, waiting: true, limit: 5 }) }

export const READ_TOOLS: Record<string, FirstRead> = {
  twitter: X_READ,
  x: X_READ,
  discord: { service: 'discord', title: 'Discord chats', tool: 'discordChats', args: (account) => ({ account, limit: 5 }) },
  linkedin: { service: 'linkedin', title: 'LinkedIn inbox', tool: 'linkedinInbox', args: (account) => ({ account, limit: 5 }) },
}

const FINISHED = new Set(['succeeded', 'failed', 'canceled', 'expired'])

export function textLines(result: unknown, limit = 6): string[] {
  const texts: string[] = []
  const visit = (value: unknown) => {
    if (typeof value === 'string') texts.push(value)
    else if (Array.isArray(value)) value.forEach(visit)
    else if (value && typeof value === 'object') {
      const entry = value as Record<string, unknown>
      if (entry.type === 'text' && typeof entry.text === 'string') texts.push(entry.text)
      else if (typeof entry.stdout === 'string') texts.push(entry.stdout)
      else if (Array.isArray(entry.content)) visit(entry.content)
    }
  }
  visit(result)
  return texts
    .flatMap((text) => text.split('\n'))
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0 && !/^[-=_]{3,}$/.test(line) && !/^(governor|conversation)\b/i.test(line) && !/^log \w+ \w+:/.test(line))
    .map((line) => line.replace(/^\d+\.\s+/, '').replace(/^them:\s*/, '“').replace(/^(“.*)$/, '$1”').replace(/ · \d{4}-\d{2}-\d{2}T[\d:.]+Z/, ''))
    .slice(0, limit)
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export async function readFirstResult(target: ConsoleTarget, account: LocalConnection): Promise<FirstResult> {
  const read = READ_TOOLS[account.platform]
  if (!read || target.kind !== 'hosted') return { lines: [] }
  const base = `/teams/${encodeURIComponent(target.teamId)}/operations`
  let answer = await api<OperationAnswer>(base, { method: 'POST', body: { operationId: crypto.randomUUID(), tool: read.tool, args: read.args(account.name) } })
  for (let tries = 0; !FINISHED.has(answer.state) && tries < 30; tries += 1) {
    await sleep(2000)
    answer = await api<OperationAnswer>(`${base}/${answer.operationId}`)
  }
  if (answer.error || answer.state !== 'succeeded') throw new ControlError(502, answer.error?.code ?? 'operationFailed', answer.error?.message ?? 'Your account could not be read just now. Try again.')
  return { lines: textLines(answer.result) }
}
