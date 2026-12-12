export interface ChannelMessage {
  id?: string
  at?: string
  from?: string | null
  fromId?: string | null
  fromMe?: boolean
  bot?: boolean
  replyTo?: string | null
  text?: string | null
}

export interface ChannelHeld {
  id?: string
  fromMe: boolean
  text: string
  time: string
  senderId?: string
}

export interface ChannelGate {
  to: string
  text: string
  said: string
  held: ChannelHeld[]
  lastId: string | null
  tagged: boolean
}

export const CHANNEL_GATE_READ = 30
export const CHANNEL_SAID_LINES = 12
export const CHANNEL_MAX_LINES = 2
export const CHANNEL_REPEAT_SHARE = 0.6
export const CHANNEL_LATE_HOURS = 6

export interface ChannelHabits {
  lines: number
  tooLong: boolean
  repeats: { from: string; text: string }[]
  repeatShare: number
  askedAt: string | null
  ageHours: number | null
  late: boolean
}
