import type { ContentKind, ContentPart } from './types'

const counted: Partial<Readonly<Record<ContentKind, readonly [string, string]>>> = { picture: ['a picture', 'pictures'], gif: ['a GIF', 'GIFs'], video: ['a video', 'videos'], sticker: ['a sticker', 'stickers'], voiceNote: ['a voice note', 'voice notes'], audio: ['a sound', 'sounds'], file: ['a file', 'files'] }
const sharedSorts: Readonly<Record<string, string>> = { reel: 'a reel', story: 'a story', profile: 'a profile', video: 'a video', post: 'a post', shared: 'something' }
const callNames: Readonly<Record<string, string>> = { video: 'Video call', voice: 'Voice call', huddle: 'Huddle' }
const callChanges: Readonly<Record<string, string>> = { started: 'started', ended: 'ended', missed: 'missed', declined: 'declined', invited: 'invitation', planned: 'planned' }
const second = 1000

export function lengthText(ms: number | undefined): string {
  if (!ms) return ''
  const seconds = Math.max(1, Math.round(ms / second))
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return hours ? `${hours}:${pad(minutes % 60)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`
}

export function sizeText(bytes: number | undefined): string {
  if (!bytes) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  const step = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** step
  return `${value < 10 && step ? value.toFixed(1) : Math.round(value)} ${units[step]}`
}

export const byText = (by: string | undefined): string => (by ? (/^[\w.]+$/.test(by) ? `@${by}` : by) : '')

type Call = Extract<ContentPart, { kind: 'call' }>

export const callName = ({ sort }: Call): string => (sort && callNames[sort]) || 'Call'

const callChange = ({ change }: Call): string => (change && callChanges[change]) || ''

export function callAbout(part: Call): string {
  const change = callChange(part)
  return [change && `${change[0]!.toUpperCase()}${change.slice(1)}`, lengthText(part.durationMs)].filter(Boolean).join(' \u00b7 ')
}

export const callText = (part: Call): string => [[callName(part), callChange(part)].filter(Boolean).join(' '), lengthText(part.durationMs)].filter(Boolean).join(' \u00b7 ')

export function partWords(part: ContentPart): string {
  switch (part.kind) {
    case 'voiceNote':
    case 'audio':
      return part.text ? `\u201c${part.text}\u201d` : part.kind === 'audio' && part.title ? [part.title, part.by].filter(Boolean).join(' by ') : 'Sent a voice note'
    case 'file':
      return part.name ? `Sent ${part.name}` : part.pictured ? 'Sent a video, sticker or file' : 'Sent a file'
    case 'sticker':
      return ['Sent a sticker', part.emoji ?? ''].filter(Boolean).join(' ')
    case 'post':
      return [`Shared ${sharedSorts[part.sort ?? 'post'] ?? 'a post'}`, part.by && `from ${byText(part.by)}`].filter(Boolean).join(' ')
    case 'link':
      return part.title ?? (part.url ? `Shared a link to ${hostOf(part.url)}` : 'Shared a link')
    case 'forward':
      return [part.by ? `Forwarded from ${part.by}` : 'Forwarded', part.text || (part.parts ?? []).map(partWords).join(', ')].filter(Boolean).join(': ')
    case 'poll':
      return part.title ? `Poll: ${part.title}` : 'Sent a poll'
    case 'checklist':
      return part.title ? `To-do list: ${part.title}` : 'Sent a to-do list'
    case 'place':
      return part.sort === 'live' ? 'Is sharing their location' : (part.title ?? 'Sent a location')
    case 'contact':
      return part.name ? `Shared ${part.name}'s contact` : 'Sent a contact'
    case 'call':
      return callText(part)
    case 'event':
      return part.text ?? 'Changed something in the chat'
    case 'reaction':
      return part.emoji ? `Reacted ${part.emoji}` : 'Reacted'
    case 'payment':
      return part.text ?? 'Sent a payment'
    case 'unreadable':
      return 'Sent a message log could not open'
    case 'unknown':
      return part.text ?? 'Sent something this card cannot draw yet'
    default:
      return part.once ? `Sent ${counted[part.kind]![0]} to view once` : `Sent ${counted[part.kind]![0]}`
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const quiet = (part: ContentPart): boolean => part.kind === 'event' && part.sort === 'edited'

export function partsSaid(parts: readonly ContentPart[]): { part: ContentPart; words: string }[] {
  const told = parts.filter((part) => !quiet(part))
  const seen = new Map<ContentKind, number>()
  for (const { kind } of told) seen.set(kind, (seen.get(kind) ?? 0) + 1)
  const said = new Map<string, ContentPart>()
  for (const part of told) {
    const many = seen.get(part.kind)!
    const plural = counted[part.kind]
    const words = many > 1 && plural ? `Sent ${many} ${plural[1]}` : partWords(part)
    if (!said.has(words)) said.set(words, part)
  }
  return [...said].map(([words, part]) => ({ part, words }))
}

export function contentWords(sent: { text: string; parts: readonly ContentPart[] }): string {
  const { text: words, parts } = sent
  if (!words) return partsSaid(parts).map((one) => one.words).join(' \u00b7 ')
  const beside = parts.filter((part) => part.kind === 'voiceNote' && part.text)
  return [words, ...beside.map(partWords)].join(' ')
}
