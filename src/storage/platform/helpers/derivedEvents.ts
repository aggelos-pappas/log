import { PEOPLE_ACCOUNT, PEOPLE_PLATFORM } from '../types'
import type { EventInsert, IdentityProfileFields } from '../types'
import { derivedEventId } from './time'

export function attachmentsSeenEvent(target: { platform: string; account: string; conversationId: string }, messageKey: string, attachments: readonly Record<string, unknown>[], platformMessageId: string | null = null): EventInsert {
  const payload = { messageKey, attachments, ...(platformMessageId ? { platformMessageId } : {}) }
  return { eventId: derivedEventId('attachmentsSeen', [messageKey, JSON.stringify(attachments), platformMessageId ?? '']), platform: target.platform, account: target.account, conversationId: target.conversationId, type: 'attachmentsSeen', with: '', text: '', box: '', payload, sourceAt: '', receivedAt: new Date().toISOString(), source: 'derived', known: true }
}

export function messageEditedEvent(target: { platform: string; account: string; conversationId: string }, messageKey: string, text: string, at: string): EventInsert {
  return { eventId: derivedEventId('messageEdited', [messageKey, text]), platform: target.platform, account: target.account, conversationId: target.conversationId, type: 'messageEdited', with: '', text, box: '', payload: { messageKey }, sourceAt: '', receivedAt: at, source: 'derived', known: true }
}

export function conversationSeenEvent(target: { platform: string; account: string; conversationId: string }, box: string, members: readonly string[], at: string, source = 'read'): EventInsert {
  return { eventId: derivedEventId('conversationSeen', [target.platform, target.account, target.conversationId, box, members.join('\u0000')]), platform: target.platform, account: target.account, conversationId: target.conversationId, type: 'conversationSeen', with: '', text: '', box, payload: { members: [...members] }, sourceAt: '', receivedAt: at, source, known: true }
}

export function normalHandle(handle: string): string {
  return handle.replace(/^@/, '').trim().toLowerCase()
}

export function identityLearnedEvent(platform: string, account: string, userId: string, handle: string, displayName: string | null, at: string, source = 'derived'): EventInsert {
  return { eventId: derivedEventId('identityLearned', [platform, normalHandle(handle), userId]), platform, account, conversationId: '', type: 'identityLearned', with: handle.replace(/^@/, ''), text: '', box: '', payload: { userId, handle: handle.replace(/^@/, ''), ...(displayName ? { displayName } : {}) }, sourceAt: '', receivedAt: at, source, known: true }
}

export function accountIdentifiedEvent(platform: string, account: string, userId: string, at: string, source = 'session'): EventInsert {
  return { eventId: derivedEventId('accountIdentified', [platform, account, userId]), platform, account, conversationId: '', type: 'accountIdentified', with: '', text: '', box: '', payload: { userId }, sourceAt: '', receivedAt: at, source, known: true }
}

export function profileSeenEvent(platform: string, account: string, userId: string, fields: IdentityProfileFields, at: string, source = 'derived'): EventInsert {
  return { eventId: derivedEventId('profileSeen', [platform, userId, JSON.stringify(fields)]), platform, account, conversationId: '', type: 'profileSeen', with: '', text: '', box: '', payload: { userId, ...fields }, sourceAt: '', receivedAt: at, source, known: true }
}

export function notificationSeenEvent(platform: string, account: string, who: string, payload: Record<string, unknown> & { key: string }, at: string): EventInsert {
  return { eventId: derivedEventId('notificationSeen', [platform, account, payload.key]), platform, account, conversationId: '', type: 'notificationSeen', with: who.replace(/^@/, ''), text: '', box: '', payload, sourceAt: at, receivedAt: at, source: 'read', known: true }
}

export interface IdentityRef {
  platform: string
  userId: string
}

export interface IdentitySeenIn {
  handle: string | null
  messageKey: string
  chatId: string
  at: string | null
  text: string
}

function peopleEvent(type: string, personId: string, key: readonly string[], payload: Record<string, unknown>, at: string, source: string): EventInsert {
  return { eventId: derivedEventId(type, [...key, at]), platform: PEOPLE_PLATFORM, account: PEOPLE_ACCOUNT, conversationId: personId, type, with: '', text: '', box: '', payload, sourceAt: '', receivedAt: at, source, known: true }
}

export function personNamedEvent(personId: string, name: string | null, by: string, at: string): EventInsert {
  return peopleEvent('personNamed', personId, [personId, name ?? ''], { personId, name, by }, at, 'owner')
}

export function identityLinkedEvent(personId: string, identity: IdentityRef, by: string, evidence: string | null, at: string, seenIn: IdentitySeenIn | null = null): EventInsert {
  return peopleEvent('identityLinked', personId, [personId, identity.platform, identity.userId], { personId, platform: identity.platform, userId: identity.userId, by, evidence, ...(seenIn ? { seenIn } : {}) }, at, 'owner')
}

export function identityUnlinkedEvent(personId: string, identity: IdentityRef, by: string, at: string): EventInsert {
  return peopleEvent('identityUnlinked', personId, [personId, identity.platform, identity.userId], { personId, platform: identity.platform, userId: identity.userId, by }, at, 'owner')
}

export function identityNotLinkedEvent(a: IdentityRef, b: IdentityRef, by: string, at: string): EventInsert {
  const [x, y] = [a, b].sort((p, q) => `${p.platform}:${p.userId}`.localeCompare(`${q.platform}:${q.userId}`))
  return peopleEvent('identityNotLinked', '', [x.platform, x.userId, y.platform, y.userId], { a: x, b: y, by }, at, 'owner')
}

export function personHatedEvent(identity: IdentityRef, personId: string | null, reason: string | null, by: string, at: string): EventInsert {
  return peopleEvent('personHated', personId ?? '', [identity.platform, identity.userId, reason ?? ''], { platform: identity.platform, userId: identity.userId, personId, reason, by }, at, 'owner')
}

export function personUnhatedEvent(identity: IdentityRef, personId: string | null, by: string, at: string): EventInsert {
  return peopleEvent('personUnhated', personId ?? '', [identity.platform, identity.userId], { platform: identity.platform, userId: identity.userId, personId, by }, at, 'owner')
}
