import type { Database } from 'bun:sqlite'
import { db } from '../store/index'
import { chatsOf, saidOnly, withHated } from '../lastWord/client'
import { hatedKeys } from '../../people/hated/client'
import { replySteps } from '../watch/client'
import { MONEY_DEAL_STAGES, MONEY_QUIET_DAYS, MONEY_THREAD_LINES } from './types'
import type { MoneyBecause, MoneyContext, MoneyFlag, MoneyLine, MoneyOptions } from './types'

const DAY_MS = 24 * 60 * 60_000

const CURRENCY = '(?:usdc|usdt|usd|eth|btc|sol|dollars?|bucks|quid|pounds?|euros?|gbp|eur|aud|cad)'

const AMOUNT = new RegExp(`[$£€]\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|m)?\\b|\\b\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k\\s?)?${CURRENCY}\\b|\\b\\d+\\s?(?:bills|grand)\\b|\\b\\d[\\d,]*(?:\\.\\d+)?\\s?[$£€]`, 'i')

const MONEY_ASK = [
  /\b(?:you\s+)?owes?\s+me\b/i,
  /\bpay\s+(?:me|us|up|it\s+back|me\s+back|what)\b/i,
  /\bpaid\s+(?:me|us)\b/i,
  /\b(?:still\s+)?(?:haven'?t|havent|have\s+not|not|didn'?t|didnt|never)\s+(?:got|gotten|get|received|recieved|seen|been\s+paid)\b[^.?!]*(?:[$£€]|\d|money|payment|funds|usdc|usdt|eth|btc|sol)/i,
  /\bsend\s+(?:me\s+)?(?:the\s+)?(?:money|payment|funds|usdc|usdt|eth|btc|sol|cash|invoice|[$£€]?\d[\d,.]*\s?(?:[$£€]|usdc|usdt|usd|dollars?|bucks|quid))\b/i,
  /\binvoice\b/i,
  /\b(?:the\s+)?(?:price|cost|fee|rate|budget)\s+(?:is|would\s+be|will\s+be|'s|for)\b/i,
  /\b(?:it'?s|its|that'?s|thats|costs?|charge|charging)\s+(?:just\s+|only\s+)?[$£€]\s?\d/i,
  /\b(?:deposit|refund|retainer|payout)\b/i,
  /\b(?:wanna|want\s+to|would\s+you|keen\s+to|interested\s+in|up\s+for)\s+(?:buy|invest|back|sponsor|pay|chip\s+in)\b/i,
  /\bsponsor(?:ship|ing)?\b/i,
  /\b(?:venmo|paypal|cash\s?app|zelle|revolut|bank\s+transfer|wallet\s+address|(?:on|via|by|through)\s+wise)\b/i,
]

const withoutLinks = (text: string): string => text.replace(/https?:\/\/\S+/g, ' ').replace(/^\[Forwarded\][^\n]*/i, ' ')

export function amountIn(text: string): string | null {
  return withoutLinks(text).match(AMOUNT)?.[0]?.trim() ?? null
}

export function asksMoney(text: string): boolean {
  const plain = withoutLinks(text)
  return MONEY_ASK.some((pattern) => pattern.test(plain))
}

export function aboutMoney(text: string): boolean {
  const plain = withoutLinks(text)
  return asksMoney(plain) || AMOUNT.test(plain)
}

export function moneyOf(lines: readonly MoneyLine[], context: MoneyContext, now: number, quietDays: number = MONEY_QUIET_DAYS): Omit<MoneyFlag, 'platform' | 'account' | 'with' | 'conversationIds'> | null {
  const last = lines.at(-1)
  if (!last?.fromOwner) return null
  const quiet = (now - Date.parse(last.at)) / DAY_MS
  if (!(quiet >= quietDays)) return null
  const lastTheirs = lines.map((line) => line.fromOwner).lastIndexOf(false)
  const mine = lines.slice(lastTheirs + 1)
  const thread = lines.slice(-MONEY_THREAD_LINES)
  const saidMoney = mine.filter((line) => asksMoney(line.text))
  const threadMoney = thread.some((line) => asksMoney(line.text))
  const factMoney = context.facts.length > 0
  const stage = context.stage
  const because: MoneyBecause[] = [...(saidMoney.length ? ['said' as const] : []), ...(factMoney ? ['fact' as const] : []), ...(stage ? ['stage' as const] : [])]
  if (!saidMoney.length && !(threadMoney && (factMoney || stage))) return null
  const asked = (saidMoney.at(-1) ?? [...thread].reverse().find((line) => asksMoney(line.text)) ?? last).text.trim()
  const amount = [...saidMoney].reverse().map((line) => amountIn(line.text)).find(Boolean) ?? [...thread].reverse().map((line) => amountIn(line.text)).find(Boolean) ?? context.facts.map(amountIn).find(Boolean) ?? null
  return { asked, amount, at: last.at, quietDays: Math.floor(quiet), chases: mine.length, because, stage }
}

interface FactRow {
  platform: string
  userId: string
  slot: string
  text: string
  deal: string | null
}

interface StageRow {
  platform: string
  account: string
  person: string
  stage: string
}

const hasTable = (on: Database, name: string): boolean => Boolean(on.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))

function moneyFactsOf(on: Database): Map<string, string[]> {
  const facts = new Map<string, string[]>()
  if (!hasTable(on, 'personFacts')) return facts
  const rows = on.prepare("SELECT platform, userId, slot, text, deal FROM personFacts WHERE closedAt IS NULL AND (deal IS NOT NULL OR slot IN ('owedToOwner', 'promisedByThem'))").all() as FactRow[]
  for (const row of rows) {
    if (!row.deal && !aboutMoney(row.text)) continue
    const key = `${row.platform}\u0000${row.userId}`
    facts.set(key, [...(facts.get(key) ?? []), row.text])
  }
  return facts
}

function dealStagesOf(on: Database): Map<string, string> {
  const stages = new Map<string, string>()
  if (!hasTable(on, 'chatPipeline')) return stages
  const rows = on.prepare(`SELECT platform, account, person, stage FROM chatPipeline WHERE stage IN (${MONEY_DEAL_STAGES.map(() => '?').join(', ')})`).all(...MONEY_DEAL_STAGES) as StageRow[]
  for (const row of rows) stages.set(`${row.platform}\u0000${row.account}\u0000${row.person}`, row.stage)
  return stages
}

export function readMoneyUnanswered(options: MoneyOptions = {}, on: Database = db()): MoneyFlag[] {
  const now = options.now ?? Date.now()
  const facts = moneyFactsOf(on)
  const stages = dealStagesOf(on)
  const hated = hatedKeys(on)
  const flags: MoneyFlag[] = []
  for (const chat of chatsOf({ ...(options.platform ? { platform: options.platform } : {}), ...(options.account ? { account: options.account } : {}) }, on)) {
    if (chat.kind !== 'dm' || withHated(chat, chat.messages, hated, [])) continue
    const said = saidOnly(chat.messages).sort((a, b) => a.ms - b.ms || a.seq - b.seq)
    if (!said.at(-1)?.fromOwner) continue
    const theirIds = [...new Set(said.filter((m) => !m.fromOwner).map((m) => m.senderUserId).filter(Boolean))]
    const personFacts = theirIds.flatMap((id) => facts.get(`${chat.platform}\u0000${id}`) ?? [])
    const stage = [...chat.conversationIds, chat.personKey, ...theirIds].map((id) => stages.get(`${chat.platform}\u0000${chat.account}\u0000${id}`)).find(Boolean) ?? null
    const flag = moneyOf(said.map((m) => ({ fromOwner: m.fromOwner, text: m.text, at: m.at })), { facts: personFacts, stage }, now, options.quietDays)
    if (flag) flags.push({ platform: chat.platform, account: chat.account, with: chat.named(), conversationIds: chat.conversationIds, ...flag })
  }
  return flags.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

const APP: Readonly<Record<string, string>> = { twitter: 'X', discord: 'Discord', telegram: 'Telegram', instagram: 'Instagram', slack: 'Slack', gmail: 'Gmail' }

export function moneyFollowUpAsk(flag: MoneyFlag): string {
  const what = flag.amount ? `the ${flag.amount}` : 'the money'
  return `Draft a follow-up to ${flag.with} on ${APP[flag.platform] ?? flag.platform} about ${what} (${flag.quietDays} days with no answer), for me to approve: nothing is sent without me. First claim the chat: \`inboxClaim\` { platform: "${flag.platform}", account: "${flag.account}", chat: "${flag.conversationIds[0] ?? ''}" }. Then ${replySteps(flag.platform, flag.account)}`
}
