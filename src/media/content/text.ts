import type { ContentKind, ContentPart, TextRead } from './types'

type Made = { part: ContentPart; thin?: boolean } | null

const once = { once: true } as const
const mediaKinds: Readonly<Record<string, ContentPart>> = {
  Photo: { kind: 'picture' },
  Document: { kind: 'file', pictured: true },
  Poll: { kind: 'poll' },
  ToDo: { kind: 'checklist' },
  Geo: { kind: 'place' },
  GeoLive: { kind: 'place', sort: 'live' },
  Venue: { kind: 'place' },
  Contact: { kind: 'contact' },
  Story: { kind: 'post', sort: 'story' },
  Dice: { kind: 'event', text: 'Rolled a dice' },
  WebPage: { kind: 'link', pictured: true },
}
const actionTexts: Readonly<Record<string, string>> = { ChatAddUser: 'Someone joined the chat', ChatDeleteUser: 'Someone left the chat', ChatJoinedByLink: 'Joined the chat', ChatJoinedByRequest: 'Joined the chat', PinMessage: 'Pinned a message', ChatEditTitle: "Changed the chat's name", ChatEditPhoto: "Changed the chat's picture", TodoCompletions: 'Ticked something on a to-do list', TodoAppendTasks: 'Added to a to-do list' }
const callActions: Readonly<Record<string, string>> = { InviteToGroupCall: 'invited', GroupCall: 'started', GroupCallScheduled: 'planned', PhoneCall: '' }
const standIns: Readonly<Record<string, ContentPart>> = {
  media: { kind: 'picture' },
  visual_media: { kind: 'picture', ...once },
  raven_media: { kind: 'picture', ...once },
  animated_media: { kind: 'gif' },
  clip: { kind: 'post', sort: 'reel', pictured: true },
  xma_clip: { kind: 'post', sort: 'reel', pictured: true },
  media_share: { kind: 'post', sort: 'post', pictured: true },
  xma_media_share: { kind: 'post', sort: 'post', pictured: true },
  felix_share: { kind: 'post', sort: 'video', pictured: true },
  reel_share: { kind: 'post', sort: 'story', pictured: true },
  story_share: { kind: 'post', sort: 'story', pictured: true },
  xma_story_share: { kind: 'post', sort: 'story', pictured: true },
  xma_reel_share: { kind: 'post', sort: 'story', pictured: true },
  xma_profile: { kind: 'post', sort: 'profile', pictured: true },
  profile: { kind: 'post', sort: 'profile', pictured: true },
  generic_xma: { kind: 'post', sort: 'shared', pictured: true },
  video_call_event: { kind: 'call' },
  action_log: { kind: 'event', text: 'Did something in the chat' },
  link: { kind: 'link' },
  like: { kind: 'reaction', emoji: '\u2764\ufe0f' },
  placeholder: { kind: 'unreadable' },
}
const fileKinds: Readonly<Record<string, ContentKind>> = { image: 'picture', video: 'video', gif: 'gif', audio: 'voiceNote', file: 'file', media: 'file', sticker: 'sticker', svg: 'picture' }

const telegramWhole = /^\[message(Media|Action)(\w+)\]$/
const standInWhole = /^\((\w+)(?: from @?([^()]+))?\)$/
const standInEnd = /(?:^|\s)\(((?:xma_)?(?:clip|media_share|story_share|reel_share|profile)|generic_xma)(?: from @?([^()]+))?\)$/
const discordCall = /^> \*(Started a call|Call ended)\.?\*$/
const discordEvent = /^> \*((?:Added|Removed|Changed the channel|Pinned a message|Joined the server|Just boosted)[\s\S]*?)\.?\*$/
const xCall = /^\((?:(voice|video) )?call (started|ended|missed)\)$/
const forwarded = /^\[Forwarded\]:\s*([\s\S]*)$/
const embedded = /^\[embed\]\s*(?:\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|(.*))/
const spoken = /\(voice note: "([\s\S]*?)"\)/g
const saved = /\((\w+) saved: ([^\n]*?\.\w{1,5})\)/g
const unsaved = /\((\w+) not downloaded: [^()]*(?:\([^()]*\)[^()]*)*\)/g
const named = /\((image|video|gif|audio|file|sticker|svg|voice note): ((?:[^()]|\([^()]*\))+)\)/g
const reacted = /^\(reacted ?(\S{0,16})\)$/u
const hole = '\u0001'

const extensionOf = (name: string): string => /\.(\w{1,5})$/.exec(name)?.[1]?.toLowerCase() ?? ''

function telegramPart(sort: string, name: string): Made {
  if (sort === 'Media') return { part: mediaKinds[name] ?? { kind: 'unknown', name }, thin: true }
  if (name in callActions) return { part: { kind: 'call', ...(callActions[name] ? { change: callActions[name] } : {}) }, thin: true }
  return { part: { kind: 'event', text: actionTexts[name] ?? 'Changed something in the chat' }, thin: true }
}

function standIn(kind: string | undefined, whose: string | undefined): Made {
  const known = kind && Object.hasOwn(standIns, kind) ? standIns[kind]! : null
  return known && { part: whose && known.kind === 'post' ? { ...known, by: whose } : known, thin: true }
}

function callOf(text: string): Made {
  const discord = discordCall.exec(text)
  if (discord) return { part: { kind: 'call', change: discord[1] === 'Call ended' ? 'ended' : 'started' }, thin: true }
  const found = xCall.exec(text)
  return found && { part: { kind: 'call', ...(found[1] ? { sort: found[1] } : {}), change: found[2]! } }
}

function wholeOf(text: string): Made {
  const call = callOf(text)
  if (call) return call
  const happened = discordEvent.exec(text)
  if (happened) return { part: { kind: 'event', text: happened[1]! } }
  const telegram = telegramWhole.exec(text)
  if (telegram) return telegramPart(telegram[1]!, telegram[2]!)
  const reaction = reacted.exec(text)
  if (reaction) return { part: { kind: 'reaction', ...(reaction[1] ? { emoji: reaction[1] } : {}) } }
  if (text === '(a card)') return { part: { kind: 'link' }, thin: true }
  if (text === '(a post)') return { part: { kind: 'post' }, thin: true }
  if (text === '(a link)') return { part: { kind: 'link' } }
  if (text === '(a payment)') return { part: { kind: 'payment' } }
  if (text === '(encrypted X Chat message)' || text.startsWith('(could not open')) return { part: { kind: 'unreadable' } }
  const other = standInWhole.exec(text)
  return other && standIn(other[1], other[2])
}

function filePart(kind: ContentKind, name: string, transcript?: string): ContentPart {
  const shown = kind === 'voiceNote' && extensionOf(name) === 'mp3' ? 'audio' : kind
  return { kind: shown, ...(name ? { name } : {}), ...(transcript ? { text: transcript } : {}) } as ContentPart
}

function namedParts(text: string): { words: string; parts: ContentPart[] } {
  const parts: ContentPart[] = []
  const paths: { kind: ContentKind; path: string }[] = []
  const rest = text
    .replace(spoken, (_all, said: string) => {
      parts.push({ kind: 'voiceNote', text: said })
      return hole
    })
    .replace(saved, (_all, kind: string, path: string) => {
      if (Object.hasOwn(fileKinds, kind)) paths.push({ kind: fileKinds[kind]!, path })
      return hole
    })
    .replace(unsaved, hole)
    .replace(named, (_all, kind: string, name: string) => {
      const made = filePart(fileKinds[kind] ?? 'voiceNote', kind === 'voice note' ? '' : name.trim(), kind === 'voice note' ? name.trim() : undefined)
      const spokenOne = made.kind === 'voiceNote' && parts.find((one) => one.kind === 'voiceNote' && one.text && !one.name)
      if (spokenOne && made.name) Object.assign(spokenOne, { name: made.name })
      else parts.push(made)
      return hole
    })
  for (const { kind, path } of paths) {
    const home = parts.find((one) => one.kind === kind && !('path' in one && one.path))
    if (home) Object.assign(home, { path })
  }
  return { words: rest.replaceAll(hole, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), parts }
}

export function readText(given: string): TextRead {
  const text = given.trim()
  if (!text) return { words: '', parts: [], thin: false }
  const whole = wholeOf(text)
  if (whole) return { words: '', parts: [whole.part], thin: Boolean(whole.thin) }
  const passed = forwarded.exec(text)
  if (passed) {
    const inside = readText(passed[1]!)
    return { words: '', parts: [{ kind: 'forward', ...(inside.words ? { text: inside.words } : {}), ...(inside.parts.length ? { parts: inside.parts } : {}) }], thin: true }
  }
  const embed = embedded.exec(text)
  if (embed) return { words: '', parts: [embed[2] ? { kind: 'link', url: embed[2], ...(embed[1] ? { title: embed[1] } : {}) } : { kind: 'link', ...(embed[3] ? { title: embed[3] } : {}) }], thin: true }
  const edited = /^\(edited\)\s*([\s\S]*)$/.exec(text)
  if (edited) {
    const inside = readText(edited[1]!)
    return { ...inside, parts: [{ kind: 'event', sort: 'edited', text: 'Edited' }, ...inside.parts] }
  }
  const shared = standInEnd.exec(text)
  const end = shared && standIn(shared[1], shared[2])
  const { words, parts } = namedParts(end ? text.slice(0, shared.index) : text)
  return { words, parts: [...parts, ...(end ? [end.part] : [])], thin: Boolean(end?.thin) }
}
