export interface SaidChat {
  conversationId: string
  kind: string
  title: string
  handle: string | null
}

export type SaidChatFound = { found: 'one'; chat: SaidChat } | { found: 'several'; chats: SaidChat[] } | { found: 'none' }
