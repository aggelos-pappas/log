import type { LivePlatform, SentKind } from './types'

const placeholder = /^\[message(Media|Action)(\w+)\]$/
const standIn = /^\((\w+)(?: from (@[\w.]+))?\)$/
const named = /^\((image|video|gif|audio|file|voice note): [^()]+\)$/
const leading = /^\((image|video|gif): [^()]+\)\s+(?=\S)/
const reacted = /^\(reacted (\S{1,16})\)$/u
const mediaWords: Readonly<Record<string, string>> = { Photo: 'Sent a picture', Document: 'Sent a video, sticker or file', Poll: 'Sent a poll', ToDo: 'Sent a to-do list', Geo: 'Sent a location', GeoLive: 'Is sharing their location', Venue: 'Sent a place', Contact: 'Sent a contact', Story: 'Shared a story', Dice: 'Rolled a dice' }
const actionWords: Readonly<Record<string, string>> = { ChatAddUser: 'Added someone to the chat', ChatDeleteUser: 'Someone left the chat', ChatJoinedByLink: 'Joined the chat', ChatJoinedByRequest: 'Joined the chat', PinMessage: 'Pinned a message', ChatEditTitle: 'Changed the chat\'s name', ChatEditPhoto: 'Changed the chat\'s picture', InviteToGroupCall: 'Invited people to a call', GroupCall: 'Started or ended a call', PhoneCall: 'Phone call' }
const standInWords: Readonly<Record<string, string>> = { media: 'Sent a photo or video', visual_media: 'Sent a photo or video', raven_media: 'Sent a photo or video to view once', animated_media: 'Sent a GIF', clip: 'Shared a reel', xma_clip: 'Shared a reel', media_share: 'Shared a post', xma_media_share: 'Shared a post', felix_share: 'Shared a video', reel_share: 'Shared a story', story_share: 'Shared a story', xma_story_share: 'Shared a story', xma_profile: 'Shared a profile', generic_xma: 'Shared something', video_call_event: 'Video call', action_log: 'Did something in the chat', link: 'Sent a link' }
const namedWords: Readonly<Record<string, string>> = { image: 'Sent a picture', video: 'Sent a video', gif: 'Sent a GIF', audio: 'Sent a voice note', file: 'Sent a file', 'voice note': 'Sent a voice note' }
const drawnKinds: Readonly<Record<string, SentKind>> = { Photo: 'image', Document: 'media' }
const drawnStandIns: Readonly<Record<string, SentKind>> = { media: 'image', visual_media: 'image', animated_media: 'image', clip: 'video', xma_clip: 'video', felix_share: 'video', media_share: 'media', xma_media_share: 'media', reel_share: 'media', story_share: 'media', xma_story_share: 'media', generic_xma: 'media' }
const drawnNames: Readonly<Record<string, SentKind>> = { image: 'image', gif: 'image', video: 'video' }
export const livePlatforms: ReadonlySet<string> = new Set(['telegram', 'discord', 'instagram', 'twitter'])

export const LIVE_PICTURE_PATH = '/api/media'
export const LIVE_FACE_PATH = '/api/face'

export const isLivePlatform = (platform: string): platform is LivePlatform => livePlatforms.has(platform)

export function placeholderWords(text: string): string | null {
  const flat = text.trim()
  const [, sort, name] = placeholder.exec(flat) ?? []
  if (sort && name) return sort === 'Media' ? (mediaWords[name] ?? 'Sent something') : (actionWords[name] ?? 'Changed something in the chat')
  const [, kind, whose] = standIn.exec(flat) ?? []
  if (kind && standInWords[kind]) return `${standInWords[kind]}${whose ? ` from ${whose}` : ''}`
  const file = named.exec(flat)?.[1]
  if (file) return namedWords[file]!
  const face = reacted.exec(flat)?.[1]
  if (face) return `Reacted ${face}`
  if (flat === '(a card)') return 'Shared a link'
  return flat === '(encrypted X Chat message)' || flat.startsWith('(could not open: ') ? 'Sent a message log could not open' : null
}

export function placeholderKind(text: string): SentKind | null {
  const flat = text.trim()
  const [, sort, name] = placeholder.exec(flat) ?? []
  if (sort) return sort === 'Media' && name ? (drawnKinds[name] ?? null) : null
  return drawnStandIns[standIn.exec(flat)?.[1] ?? ''] ?? drawnNames[(named.exec(flat) ?? leading.exec(flat))?.[1] ?? ''] ?? null
}

export const pictureAddressOf = (messageKey: string): string => `${LIVE_PICTURE_PATH}?key=${encodeURIComponent(messageKey)}`

export function livePicturePath(messageKey: string): string | null {
  return livePlatforms.has(messageKey.slice(0, Math.max(0, messageKey.indexOf(':')))) ? pictureAddressOf(messageKey) : null
}
