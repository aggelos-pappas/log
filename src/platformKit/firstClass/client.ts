import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { COMMAND_INDEX } from '../../cli/runner/helpers/commandIndex'
import { PLATFORM_LABELS, PLATFORMS } from '../../cli/runner/helpers/platforms'
import { KNOWN_TYPES } from '../../inbox/store/types'
import { CAPABILITIES } from '../capability/helpers/table'
import { WATCHER_PLATFORMS } from '../watcher/types'
import { FIRST_CLASS_GAPS } from './helpers/index'
import { PIECE_IDS, PIECES, REFERENCE_PLATFORM } from './types'
import type { PieceId, PlatformGaps } from './types'

function sourcesUnder(dir: string): string {
  if (!existsSync(dir)) return ''
  return readdirSync(dir, { withFileTypes: true }).map((e) => (e.isDirectory() ? sourcesUnder(join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? readFileSync(join(dir, e.name), 'utf8') : '')).join('\n')
}

function pagesIn(dir: string): number {
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).length : 0
}

function capable(platform: string, noun: string, verb: string): boolean {
  return CAPABILITIES.some((c) => c.noun === noun && c.verb === verb && platform in c.platforms)
}

export function piecesOf(root: string, platform: string): Record<PieceId, boolean> {
  const cli = sourcesUnder(join(root, 'src', 'cli', platform))
  const types = KNOWN_TYPES[platform] ?? []
  const watched = (WATCHER_PLATFORMS as readonly string[]).includes(platform)
  return {
    session: COMMAND_INDEX.some((c) => c.platform === platform && c.name === 'session'),
    liveWatch: watched,
    eventTypes: types.includes('message') && types.includes('ownMessage'),
    catchUp: watched && /\bcatchUp: |platformWatchCommand\(/.test(cli),
    activity: types.includes('notification'),
    chatsList: capable(platform, 'chats', 'list'),
    messagesRead: capable(platform, 'messages', 'read'),
    messagesWatch: capable(platform, 'messages', 'watch'),
    messagesSend: capable(platform, 'messages', 'send'),
    messagesReact: capable(platform, 'messages', 'react'),
    voiceNotesSend: capable(platform, 'voiceNotes', 'send'),
    readFromDb: /\breadSourceFor\(/.test(cli),
    claimOnSend: /\bguardSend\(/.test(cli),
    catchUpBeforeSend: /\bwaitCaughtUp\(/.test(cli),
    plays: pagesIn(join(root, 'docs', 'useCases', platform)) > 0,
  }
}

export function gapProblems(platform: string, have: Readonly<Record<PieceId, boolean>>, declared: PlatformGaps | undefined): string[] {
  if (!declared) return [`${platform}: not in FIRST_CLASS_GAPS, so nobody can see what it lacks`]
  const problems: string[] = []
  for (const id of PIECE_IDS) {
    const gap = declared[id]
    if (!have[id] && !gap) problems.push(`${platform}: ${PIECES[id].title} (${id}) isn't there and isn't listed as a gap. ${PIECES[id].build}`)
    if (have[id] && gap) problems.push(`${platform}: ${PIECES[id].title} (${id}) is listed as a gap but is there now: take it out of FIRST_CLASS_GAPS`)
    if (gap && !gap.why.trim()) problems.push(`${platform}: ${id} has no reason`)
  }
  return problems
}

export function firstClassProblems(root: string, platforms: readonly string[] = PLATFORMS): string[] {
  const reference = piecesOf(root, REFERENCE_PLATFORM)
  const lost = PIECE_IDS.filter((id) => !reference[id]).map((id) => `${REFERENCE_PLATFORM}: the reference platform lost ${PIECES[id].title} (${id})`)
  const unknown = Object.keys(FIRST_CLASS_GAPS).filter((p) => !(platforms as readonly string[]).includes(p)).map((p) => `${p}: in FIRST_CLASS_GAPS but not a platform`)
  return [...lost, ...unknown, ...platforms.filter((p) => p !== REFERENCE_PLATFORM).flatMap((p) => gapProblems(p, piecesOf(root, p), FIRST_CLASS_GAPS[p as keyof typeof FIRST_CLASS_GAPS]))]
}

const labelOf = (platform: string) => (PLATFORM_LABELS as Readonly<Record<string, string>>)[platform] ?? platform

function missingOf(platform: string): PieceId[] {
  const gaps: PlatformGaps = FIRST_CLASS_GAPS[platform as keyof typeof FIRST_CLASS_GAPS] ?? {}
  return PIECE_IDS.filter((id) => gaps[id]?.status === 'missing')
}

export function firstClassLine(platforms: readonly string[] = PLATFORMS): string {
  const silent = platforms.filter((p) => missingOf(p).includes('liveWatch'))
  const partial = platforms.filter((p) => p !== REFERENCE_PLATFORM && !silent.includes(p) && missingOf(p).length)
  const parts = [
    ...(silent.length ? [`nothing arrives live from ${silent.map(labelOf).join(', ')}, so never say there is no news there without reading it`] : []),
    ...(partial.length ? [`live but missing pieces: ${partial.map((p) => `${labelOf(p)} (${missingOf(p).map((id) => PIECES[id].title.toLowerCase()).join(', ')})`).join('; ')}`] : []),
  ]
  return parts.length ? `log platforms not as complete as ${labelOf(REFERENCE_PLATFORM)}: ${parts.join('. ')}. Each gap, what it causes and how to close it: docs/platforms/firstClass.md` : ''
}

export function firstClassMarkdown(platforms: readonly string[] = PLATFORMS): string {
  const others = platforms.filter((p) => p !== REFERENCE_PLATFORM)
  const cell = (p: string, id: PieceId) => {
    const gap = (FIRST_CLASS_GAPS[p as keyof typeof FIRST_CLASS_GAPS] as PlatformGaps | undefined)?.[id]
    return !gap ? 'yes' : gap.status === 'missing' ? '**no**' : 'n/a'
  }
  const sections = others.map((p) => {
    const gaps = FIRST_CLASS_GAPS[p as keyof typeof FIRST_CLASS_GAPS] as PlatformGaps
    const rows = PIECE_IDS.filter((id) => gaps[id]).map((id) => `| ${PIECES[id].title} | ${gaps[id]!.status === 'missing' ? PIECES[id].symptom : 'nothing: the platform has no such thing'} | ${gaps[id]!.why} |`)
    return [`### ${labelOf(p)}`, '', ...(rows.length ? ['| Gap | What you notice | Why |', '| --- | --- | --- |', ...rows] : ['Nothing is missing.']), ''].join('\n')
  })
  return [
    '# First-class platforms',
    '',
    `${labelOf(REFERENCE_PLATFORM)} is the platform log does everything for. This page lists what every other platform still lacks, what you notice because of it, and how to close it.`,
    '',
    'Written by `bun run docs:build` from `src/platformKit/firstClass`. `bun run check:firstClass` measures each platform\'s code on every commit and push. It fails when a piece is absent and not listed here, or listed here and already built. Not edited by hand.',
    '',
    '## Every platform at a glance',
    '',
    `| Piece | ${[REFERENCE_PLATFORM, ...others].map(labelOf).join(' | ')} |`,
    `| --- | ${[REFERENCE_PLATFORM, ...others].map(() => '---').join(' | ')} |`,
    ...PIECE_IDS.map((id) => `| ${PIECES[id].title} | yes | ${others.map((p) => cell(p, id)).join(' | ')} |`),
    '',
    '**no** is a gap to close. n/a means the platform has no such thing.',
    '',
    '## What each platform lacks',
    '',
    ...sections,
    '## Closing a gap',
    '',
    'These are the steps for a new platform too: `log new platform <name>` lists every piece below as a gap from its first commit. Once a piece is built, take it out of `FIRST_CLASS_GAPS` (`src/platformKit/firstClass/helpers/gaps.ts`).',
    '',
    ...PIECE_IDS.map((id, i) => `${i + 1}. **${PIECES[id].title}** (\`${id}\`). ${PIECES[id].build}`),
    '',
    '## Related',
    '',
    '- [First-class spec](../specs/firstClass.md) · [Platform scaffold spec](../specs/platformScaffold.md) · [Event types](../eventTypes.md)',
    '',
  ].join('\n')
}
