export type EngineStoreName = 'xInbox' | 'xNotifications' | 'xLastCall' | 'xThreads' | 'discordServers' | 'discordThreads' | 'discordVoiceRoom' | 'discordVoiceRoomAsk' | 'linkedinConnects' | 'clientDocs'

export interface EngineStoreSpec {
  platform: string
  file: string
  splits: readonly string[]
}

export const ENGINE_STORES: Record<EngineStoreName, EngineStoreSpec> = {
  xInbox: { platform: 'twitter', file: 'inboxSync.json', splits: ['xchat'] },
  xNotifications: { platform: 'twitter', file: 'notifications.json', splits: ['rows', 'engagements'] },
  xLastCall: { platform: 'twitter', file: 'lastCall.json', splits: [] },
  xThreads: { platform: 'twitter', file: 'threads.json', splits: ['posts'] },
  discordServers: { platform: 'discord', file: 'servers.json', splits: [] },
  discordThreads: { platform: 'discord', file: 'threads.json', splits: [] },
  discordVoiceRoom: { platform: 'discord', file: 'voiceRoom.json', splits: [] },
  discordVoiceRoomAsk: { platform: 'discord', file: 'voiceRoomAsk.json', splits: [] },
  linkedinConnects: { platform: 'linkedin', file: 'connects.json', splits: [] },
  clientDocs: { platform: 'log', file: 'clientDocs.json', splits: ['builtAt'] },
}

export const ENGINE_HEAD_PART = 'head'
