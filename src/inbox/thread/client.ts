import { heldText, judgeText } from '../judge/index'
import { THREAD_CHARS, THREAD_TURNS } from './types'
import type { ThreadRead, ThreadTurn } from './types'

export function turnText(turn: Pick<ThreadTurn, 'fromOwner' | 'text'>, max: number = THREAD_CHARS): string {
  const raw = turn.text ?? ''
  const judged = turn.fromOwner ? null : judgeText(raw)
  if (judged?.verdict === 'held') return heldText(judged, raw.length)
  const one = raw.replace(/\s+/g, ' ').trim() || '(no text)'
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

export function threadLines(read: ThreadRead, options: { indent?: string; title?: string; skip?: ReadonlySet<string>; time?: (iso: string) => string } = {}): string[] {
  const pad = options.indent ?? '      '
  const turns = read.turns.slice(-THREAD_TURNS).filter((t) => !options.skip?.has(t.id))
  if (!turns.length && read.complete) return []
  const lines = [`${pad}${options.title ?? 'the thread it is part of, oldest first'}${read.earlier || read.turns.length > THREAD_TURNS ? ' (earlier turns not shown)' : ''}:`]
  for (const t of turns) lines.push(`${pad}  ${t.at && options.time ? `${options.time(t.at)} ` : ''}${t.fromOwner ? 'the owner' : t.who}: "${turnText(t)}"${t.url ? ` ${t.url}` : ''}${read.answers && t.id === read.answers ? ' <- what it answers' : ''}`)
  if (!read.complete) lines.push(`${pad}  (context incomplete${read.note ? `: ${read.note}` : ''}; what is above is all log holds of the thread)`)
  return lines
}
