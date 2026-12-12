export interface AwayRoom {
  serverId: string
  server: string
  channelId?: string
  channel?: string
  by: string
  at: string
}

export interface AwaySwitch {
  by: string
  at: string
}

export interface AwayState {
  on: AwaySwitch | null
  rooms: AwayRoom[]
}

export type AwayRoomTarget = Pick<AwayRoom, 'serverId' | 'server' | 'channelId' | 'channel'>

export const AWAY_LOOK_READ = 50
export const AWAY_OPEN_HOURS = 6
export const AWAY_SERVER_CHANNELS = 3

export interface AwayHeard {
  id: string
  from: string
  fromId: string
  text: string
  at: string
  ageMinutes: number
}

export interface AwayOpening extends AwayHeard {
  answers: { from: string; text: string }[]
  talkedBefore: boolean
}

export interface AwayLook {
  toYou: AwayHeard[]
  openings: AwayOpening[]
}
