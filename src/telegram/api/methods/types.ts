export interface TelegramMethod {
  name: string
  id: string
  params: string[]
  result: string
}

export interface TelegramAction {
  command: string
  tool: string
  effect: 'read' | 'write'
  methods: string[]
}

export type MethodUse = { kind: 'action'; action: TelegramAction } | { kind: 'apiCall' } | { kind: 'apiCallLive' } | { kind: 'refused' }
