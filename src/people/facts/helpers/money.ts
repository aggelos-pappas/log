import { CURRENCY_SYMBOLS, CURRENCY_WORDS } from '../types'
import type { DebtSide, NamedAmount } from '../types'

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`

const WORDS = Object.keys(CURRENCY_WORDS).sort((a, b) => b.length - a.length).join('|')

const SYMBOLS = Object.keys(CURRENCY_SYMBOLS).map((s) => s.replace(/[$]/g, '\\$')).join('|')

const EDGE_BEFORE = String.raw`(?<![\p{L}\p{N}.,])`

const EDGE_AFTER = String.raw`(?![\p{L}\p{N}])`

const SYMBOL_FIRST = new RegExp(`(?<sym>${SYMBOLS})\\s?(?<num>${NUMBER})(?<mult>k)?${EDGE_AFTER}`, 'giu')

const NUMBER_FIRST = new RegExp(`${EDGE_BEFORE}(?<num>${NUMBER})(?<mult>k)?\\s?(?<code>${SYMBOLS}|${WORDS})${EDGE_AFTER}`, 'giu')

const CODE_FIRST = new RegExp(`${EDGE_BEFORE}(?<code>${WORDS})\\s?(?<num>${NUMBER})(?<mult>k)?${EDGE_AFTER}`, 'giu')

const valueOf = (num: string, mult: string | undefined): number => Number(num.replace(/,/g, '')) * (mult ? 1000 : 1)

const currencyOf = (mark: string): string | null => CURRENCY_SYMBOLS[mark] ?? CURRENCY_WORDS[mark.toLowerCase()] ?? null

export function amountsIn(text: string): NamedAmount[] {
  const found: (NamedAmount & { at: number })[] = []
  for (const pattern of [SYMBOL_FIRST, NUMBER_FIRST, CODE_FIRST]) {
    for (const m of text.matchAll(pattern)) {
      const groups = m.groups ?? {}
      const currency = currencyOf(groups.sym ?? groups.code ?? '')
      const amount = valueOf(groups.num ?? '', groups.mult)
      if (!currency || !Number.isFinite(amount) || amount <= 0) continue
      if (found.some((f) => Math.abs(f.at - (m.index ?? 0)) < m[0].length && f.amount === amount)) continue
      found.push({ amount, currency, at: m.index ?? 0 })
    }
  }
  return found.sort((a, b) => a.at - b.at).map(({ amount, currency }) => ({ amount, currency }))
}

export function amountOf(text: string): NamedAmount | null {
  return amountsIn(text)[0] ?? null
}

const SPEAKER_OWES = [/\b(?:i|im|i'm|ill|i'll|i'd|id|we)\b[^.!?]{0,24}?\bowe\b[^.!?]{0,6}?\b(?:you|u|ya|ye)\b/iu, /\b(?:i|im|i'm|ill|i'll|we)\b[^.!?]{0,16}?\bpay\b[^.!?]{0,12}?\bback\b/iu, /\bpay (?:you|u|ya) back\b/iu]

const LISTENER_OWES = [/\b(?:you|u|ya)\b[^.!?]{0,24}?\bowe\b[^.!?]{0,6}?\b(?:me|us)\b/iu, /\bpay (?:me|us) back\b/iu]

export function debtSideOf(text: string): DebtSide | null {
  const speaker = SPEAKER_OWES.some((p) => p.test(text)) && !/\bpay (?:me|us) back\b/iu.test(text)
  const listener = LISTENER_OWES.some((p) => p.test(text))
  if (speaker === listener) return null
  return speaker ? 'speaker' : 'listener'
}
