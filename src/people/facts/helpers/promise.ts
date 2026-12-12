import { DEAL_SLOT } from '../../../storage/platform/types'
import { amountOf, debtSideOf } from './money'

const ASKED = /^(?:could|can|would|will|do|did|are|is|have|has|should|shall|wanna|want) (?:you|u|ya|we|they|he|she)\b/u
const SOFT = '(?:just|really|definitely|def|deffo|defo|actually|literally|also|still|totally|100%|for sure|then|now|so)'
const ME = `(?:i|we|i'm|im|i am|we're|we are)(?:\\s+${SOFT}){0,2}`
const WILL = `(?:'ll|will|shall|going to|gonna|go to|promise(?: to)?|guarantee|plan to|am going to|'m going to|m going to|am gonna|'m gonna|m gonna|committed to|happy to|'d be happy to|on it|got you|got u)`
const COMMITS = [
  new RegExp(`\\b${ME}\\s*${WILL}\\b`, 'u'),
  /\b(?:ill|imma|ima|i'mma|im gonna|im going to|ive got you|ive got u)\b/u,
  /\b(?:lemme|let me) (?!know\b|see\b|think\b|guess\b|ask\b)/u,
  /^(?:will|gonna|going to|promise to|happy to|on it|count on me)\b/u,
]
const OFFERS = new RegExp(`\\b${ME}\\s*can\\b(?=.*\\b(?:you|u|ya|your|ur|for us|for you)\\b)`, 'u')
const NOW = /\b(?:today|tonight|tomorrow|now|right away|asap|later|soon|this week|next week|in a (?:bit|sec|second|minute|min|few)|shortly|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/u
const DOING = new RegExp(`\\b${ME}\\s+(?:send|get|make|do|fix|add|call|pay|give|start|sort|set ?up|push|ship|book|check|finish|build|post|share|transfer|bring|make sure|find|introduce|connect|hire|fund|cover|buy)\\b`, 'u')
const FOR_THEM = /\b(?:you|u|ya|your|ur|us|for us|for you)\b/u
const CAN_SOON = new RegExp(`\\b${ME}\\s*can\\b`, 'u')
const REPORTED = /\b(?:he|she|they|it) (?:said|says|told|reckons)\b/u
const ONLY_WISH = /\b(?:i|we) (?:would|could|might|wish|hope|want|need|wanna)\b/u
const ELSEWHERE = /^(?:he|she|they|it|this|that|people|everyone|someone|you|u)\b/u
const FIRST_PERSON = /\b(?:i|we|i'm|im|ill|imma|ima|me|us)\b/u

export function promiseShapeOf(text: string): boolean {
  const line = text.toLowerCase().replace(/[’‘`]/gu, "'").replace(/\s+/gu, ' ').trim()
  if (!line || line.endsWith('?') || ASKED.test(line)) return false
  if (ELSEWHERE.test(line) && !FIRST_PERSON.test(line)) return false
  if (REPORTED.test(line) && !/^(?:i|we|i'm|im|ill)\b/u.test(line)) return false
  const commits = COMMITS.some((pattern) => pattern.test(line)) || OFFERS.test(line) || (DOING.test(line) && (NOW.test(line) || FOR_THEM.test(line))) || (CAN_SOON.test(line) && NOW.test(line))
  if (!commits) return false
  if (ONLY_WISH.test(line) && !COMMITS.some((pattern) => pattern.test(line))) return false
  return true
}

export function fitsSlot(slot: string, text: string): boolean {
  if (slot === 'promisedByOwner' || slot === 'promisedByThem') return promiseShapeOf(text)
  if (slot === 'owes' || slot === 'owedToOwner') return debtSideOf(text) !== null
  if (slot === DEAL_SLOT) return amountOf(text) !== null
  return true
}
