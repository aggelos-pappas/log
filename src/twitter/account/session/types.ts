import type { EngagerKind, EngagerSync, NotificationSync } from '../../notification/feed/types'

export type TwitterLoginState = 'loggedIn' | 'loggedOut' | 'restricted' | 'unknown'

export interface TwitterGovernor {
  hour_count: number
  day_count: number
  daily_cap: number
  mutation_count: number
  cooldown_active: boolean
  cooldown_remaining_s: number
}

export type TwitterAction = 'ping' | 'follows' | 'inbox' | 'followers' | 'userPosts' | 'notifications' | 'postEngagers' | 'webClient' | 'xchatContacts' | 'xchatUnlock' | 'xchatWatch' | 'pictures' | 'faces' | 'reply' | 'quote' | 'like' | 'repost' | 'delete' | 'dm' | 'follow' | 'post' | 'react' | 'lists' | 'listCreate' | 'listAdd' | 'ownActivity'

export const TWITTER_WRITES: readonly TwitterAction[] = ['reply', 'quote', 'like', 'dm', 'follow', 'post', 'react', 'listCreate', 'listAdd']

export type TwitterEvent = 'sent' | 'dropped' | 'throttled' | 'dailyLimit' | 'gone' | 'tooBig' | 'automated' | 'duplicate' | 'sessionDead' | 'restricted' | 'failed'

export interface TwitterEngineSpec {
  action: TwitterAction
  live?: boolean
  approvedBy?: string
  text?: string
  tweetUrl?: string
  userId?: string
  handles?: string[]
  limit?: number
  cursor?: string
  conversationId?: string
  withHandle?: string
  force?: boolean
  chatPin?: string
  export?: boolean
  full?: boolean
  seconds?: number
  media?: string[]
  pages?: number
  screenName?: string
  mediaEvents?: string[]
  messages?: readonly { chat: string; id: string }[]
  olderPages?: number
  messageId?: string
  emoji?: string
  remove?: boolean
  name?: string
  description?: string
  private?: boolean
  listId?: string
  postId?: string
  kind?: EngagerKind
  user?: string
  mediaOnly?: boolean
}

export type XChatOpenState = 'waitingForKey' | 'waitingForUnlock' | 'waitingForRetry' | 'neverOpens'

export type XChatOpenFailure = 'keyNeverShared' | 'locked' | 'damaged' | 'signatureRefused' | 'unreadable' | 'sourceGone'

export interface TwitterInboxSync {
  mode: 'full' | 'delta'
  newEvents: number
  newMessages?: number
  reopened?: number
  xchatPages?: number
  xchatConversations?: number
  legacyPages: number
  requests?: number
  requestMessages?: number
  requestPages?: number
  requestsError?: string
  unopenedMessages?: number
  unopenedChats?: number
  unopenedStates?: Partial<Record<XChatOpenState, number>>
  neverOpensWhy?: Partial<Record<XChatOpenFailure, number>>
  xchatFinished?: boolean
  since?: string
  seconds: number
  maxSequenceId: string
}

export interface XChatLiveEvent {
  type?: string
  state?: string
  error?: string
  id?: string
  conversationId?: string
  time?: string | null
  senderId?: string
  text?: string
  fromMe?: boolean
  from?: string | null
  box?: string
  encrypted?: boolean
  openedLate?: { tries: number; waitedSeconds: number; firstError: string }
}

export interface TwitterFollow {
  handle: string
  followsYou?: boolean
  youFollow?: boolean
  error?: string
  event?: TwitterEvent
}

export interface TwitterDmPerson {
  userId: string
  handle?: string | null
  name?: string | null
  followsYou?: boolean | null
  youFollow?: boolean | null
  pictureUrl?: string | null
}

export interface TwitterDmThread {
  conversationId: string
  box: 'inbox' | 'request' | 'xchat'
  type: 'oneToOne' | 'group'
  name?: string | null
  with: TwitterDmPerson[]
  lastAt?: string | null
  lastFromMe: boolean
  lastText?: string | null
  unread: boolean
  openedByThem?: boolean
  youReactedOnly?: boolean
  request?: string
  messagesLoaded: number
  conversationIds?: string[]
  boxes?: TwitterDmThread['box'][]
}

export interface TwitterDmConversation {
  conversationId: string
  box: TwitterDmThread['box']
  with: TwitterDmThread['with']
  messages: TwitterDmMessage[]
}

export interface TwitterDmMessage {
  id: string
  conversationId: string
  time?: string | null
  senderId: string
  recipientId?: string | null
  text: string
  fromMe?: boolean
  from?: string | null
  media?: TwitterDmMedia[]
  unopened?: boolean
  error?: string
}

export interface TwitterDmMedia {
  type?: string
  audio?: boolean
  filename?: string
  path?: string
  error?: string
}

export interface TwitterPostMedia {
  type: string
  url?: string | null
  videoUrl?: string | null
  durationMs?: number | null
}

export interface TwitterPost {
  id: string
  url: string
  createdAt: string | null
  text: string
  repostOf: string | null
  isQuote: boolean
  likes: number
  reposts: number
  replies: number
  quotes: number
  views: number
  media: TwitterPostMedia[]
}

export interface TwitterFollower {
  userId: string
  handle?: string | null
  name?: string | null
  bio: string
  website?: string | null
  bioLinks?: string[]
  location: string
  followers: number | null
  following: number | null
  posts: number | null
  canDm: boolean | null
  protected: boolean | null
  createdAt?: string | null
  pictureUrl?: string | null
  profileMissing?: boolean
}

export interface TwitterSessionAnswer {
  ok: boolean
  code?: string
  detail?: string
  loginState?: TwitterLoginState
  httpStatus?: number
  userId?: string
  screenName?: string | null
  name?: string | null
  rateLimitReset?: number | null
  governor?: TwitterGovernor
  event?: TwitterEvent
  checked?: TwitterFollow[]
  tweetId?: string
  mediaIds?: string[]
  conversationId?: string
  messageId?: string
  mode?: string
  liked?: boolean
  reposted?: boolean
  deleted?: boolean
  followed?: boolean
  handle?: string
  already?: boolean
  limits?: Record<string, string>
  pages?: number
  threads?: TwitterDmThread[]
  waitingOnYou?: number
  reactedToYou?: number
  messages?: TwitterDmMessage[]
  unopened?: number
  conversations?: TwitterDmConversation[]
  sync?: TwitterInboxSync
  forcedPast?: string
  followers?: TwitterFollower[]
  nextCursor?: string | null
  user?: TwitterFollower
  posts?: TwitterPost[]
  complete?: boolean
  contacts?: string[]
  storePath?: string
  notificationSync?: NotificationSync
  postId?: string
  kind?: EngagerKind
  engagerSync?: EngagerSync
}

export interface TwitterEngineRun {
  answer: TwitterSessionAnswer
  refreshed: Record<string, string> | null
}

export type TwitterGate = { ok: true } | { ok: false; code: 'accountNotTwitter' | 'accountDeactivated' | 'noTwitterSession'; detail: string }
