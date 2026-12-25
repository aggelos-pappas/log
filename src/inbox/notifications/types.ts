export const NOTIFICATION_ACTIONS = ['reply', 'quote', 'mention', 'message', 'like', 'reaction', 'repost', 'follow', 'call', 'newPost', 'addedToList', 'other'] as const

export type NotificationAction = (typeof NOTIFICATION_ACTIONS)[number]

export interface NotificationPerson {
  userId: string
  handle: string | null
  name: string | null
  pictureUrl: string | null
  pictureHash: string | null
  verified: boolean | null
  followers: number | null
  followsYou: boolean | null
}

export interface NotificationMedia {
  type: string
  url: string
  width: number | null
  height: number | null
}

export interface NotificationThing {
  ref: string | null
  text: string | null
  url: string | null
  media: NotificationMedia[]
}

export interface NotificationPlace {
  chatId: string
  kind: 'dm' | 'group' | 'channel'
  name: string | null
}

export interface NotificationOrigin {
  table: 'engineState' | 'interactions' | 'messages' | 'events'
  keys: string[]
}

export interface LogNotification {
  id: string
  platform: string
  account: string
  action: NotificationAction
  at: string | null
  people: NotificationPerson[]
  target: NotificationThing | null
  said: NotificationThing | null
  place: NotificationPlace | null
  origin: NotificationOrigin
}

export interface NotificationAsk {
  platform: string
  actions?: readonly NotificationAction[]
  limit?: number
}

export type NotificationState = 'stored' | 'dropped' | 'recordedOnly' | 'noEvidence'

export interface NotificationKindDoc {
  action: NotificationAction | null
  label: string
  upstream: string
  state: NotificationState
  about: string
}
