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
