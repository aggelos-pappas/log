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
