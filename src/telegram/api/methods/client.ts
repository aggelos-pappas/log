import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { MethodUse, TelegramAction, TelegramMethod } from './types'

export const WEB_A_SCHEMA = join(import.meta.dir, '..', '..', '..', '..', 'vendor', 'telegramWebA', 'api.tl')
export const WEB_A_LAYER = 234

export const TELEGRAM_ACTIONS: TelegramAction[] = [
  { command: 'log telegram session check', tool: 'telegramSessionCheck', effect: 'read', methods: ['users.getUsers'] },
  { command: 'log telegram session signIn', tool: 'telegramSessionSignIn', effect: 'write', methods: ['auth.sendCode', 'auth.signIn', 'account.getPassword', 'auth.checkPassword'] },
  { command: 'log telegram chats', tool: 'telegramChats', effect: 'read', methods: ['messages.getDialogs'] },
  { command: 'log telegram read', tool: 'telegramRead', effect: 'read', methods: ['messages.getHistory', 'contacts.resolveUsername'] },
  { command: 'log telegram watch', tool: 'telegramWatch', effect: 'read', methods: ['updates.getState', 'updates.getDifference'] },
  { command: 'log telegram send', tool: 'telegramSend', effect: 'write', methods: ['messages.sendMessage'] },
  { command: 'log telegram group info', tool: 'telegramGroupInfo', effect: 'read', methods: ['channels.getFullChannel', 'messages.getFullChat'] },
  { command: 'log telegram group leave', tool: 'telegramGroupLeave', effect: 'write', methods: ['channels.leaveChannel', 'messages.deleteChatUser', 'channels.getChannels', 'messages.getChats'] },
  { command: 'log telegram group join', tool: 'telegramGroupJoin', effect: 'write', methods: ['channels.joinChannel', 'messages.importChatInvite'] },
]

const READ_VERBS = ['get', 'search', 'check', 'resolve']

export const READ_REFUSED = new Set([
  'messages.getBotCallbackAnswer',
  'messages.getMessagesViews',
  'messages.getInlineBotResults',
  'auth.exportAuthorization',
  'auth.exportLoginToken',
  'messages.exportChatInvite',
  'channels.exportMessageLink',
  'payments.getPaymentForm',
  'messages.getWebViewResult',
])

export const WRITE_REFUSED = new Set([
  'account.deleteAccount',
  'auth.logOut',
  'auth.resetAuthorizations',
  'account.resetAuthorization',
  'auth.dropTempAuthKeys',
  'account.updatePasswordSettings',
  'account.changePhone',
  'account.sendChangePhoneCode',
  'auth.bindTempAuthKey',
  'auth.importAuthorization',
  'auth.acceptLoginToken',
  'account.resetPassword',
  'account.declinePasswordReset',
  'payments.sendPaymentForm',
  'payments.sendStarsForm',
  'payments.transferStarGift',
  'payments.convertStarGift',
  'channels.deleteChannel',
  'messages.deleteHistory',
  'messages.deleteChat',
])

export function webAMethods(text: string = readFileSync(WEB_A_SCHEMA, 'utf8')): TelegramMethod[] {
  const at = text.indexOf('---functions---')
  if (at < 0) return []
  const out: TelegramMethod[] = []
  for (const raw of text.slice(at).split('\n').slice(1)) {
    const line = raw.trim()
    if (!line || line.startsWith('//') || line.startsWith('---') || !line.includes(' = ')) continue
    const [head, result] = line.replace(/;$/, '').split(' = ')
    const parts = head.split(' ')
    const [name, id] = parts[0].split('#')
    const params = parts.slice(1).filter((p) => p.includes(':') && !p.startsWith('{') && !p.endsWith(':#')).map((p) => p.split(':')[0])
    out.push({ name, id, params, result })
  }
  return out
}

export function isReadMethod(name: string): boolean {
  if (READ_REFUSED.has(name)) return false
  const verb = name.split('.').pop() ?? ''
  return READ_VERBS.some((v) => new RegExp(`^${v}[A-Z]`).test(verb))
}

export function methodUse(name: string): MethodUse {
  const action = TELEGRAM_ACTIONS.find((a) => a.methods.includes(name))
  if (action) return { kind: 'action', action }
  if (isReadMethod(name)) return { kind: 'apiCall' }
  if (WRITE_REFUSED.has(name)) return { kind: 'refused' }
  return { kind: 'apiCallLive' }
}
