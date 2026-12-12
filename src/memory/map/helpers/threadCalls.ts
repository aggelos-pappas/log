export type CallStatus = 'started' | 'ended' | 'missed'

export interface ThreadCall {
  status: CallStatus
  platform: string
}

const discordMarkers = new Map<string, CallStatus>([
  ['> *started a call.*', 'started'],
  ['> *call ended*', 'ended'],
])

const adapters: Readonly<Record<string, (text: string) => CallStatus | undefined>> = {
  discord: (text) => discordMarkers.get(text.trim().toLowerCase()),
}

export function threadCallOf(platform: string, text: string): ThreadCall | null {
  const key = platform.toLowerCase()
  const status = Object.hasOwn(adapters, key) ? adapters[key](text) : undefined
  return status ? { status, platform: key } : null
}
