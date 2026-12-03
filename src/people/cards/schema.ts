import { z } from 'zod'
import { CARD_LIMITS as L, CARD_PLATFORMS, CARD_TONES, FACT_ICONS, FIELD_KINDS, NOTE_KINDS, PEOPLE_BLOCK, PERSON_BLOCK, REACH_OUT_BLOCK, THREAD_BLOCK } from './types.ts'

const line = (max: number = L.line) => z.string().trim().min(1).max(max)
const photo = z.string().trim().max(2000).refine((value) => /^https:\/\//.test(value) || /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(value), 'photo must be https or a data image')
const platform = z.enum(CARD_PLATFORMS)
const status = z.strictObject({ label: line(40), tone: z.enum(CARD_TONES) })
const action = z.strictObject({ label: line(40), run: line(L.text).optional() })

const person = z.strictObject({
  name: line(L.name),
  handle: line(L.name).optional(),
  photo: photo.optional(),
  line: line().optional(),
  platforms: z.array(z.strictObject({ platform, handle: line(L.name).optional() })).max(L.platforms).optional(),
  status: status.optional(),
  when: line(24).optional(),
})

const sourced = z.strictObject({ text: line(L.quote), source: line().optional(), platform: platform.optional(), when: line(40).optional() })

const historyItem = z.strictObject({
  who: line(L.name).optional(),
  did: line(),
  quote: line(L.quote).optional(),
  when: line(40).optional(),
  platform: platform.optional(),
  mine: z.boolean().optional(),
  next: z.boolean().optional(),
  late: z.boolean().optional(),
  gap: z.boolean().optional(),
  files: z.array(line(80)).max(6).optional(),
  tag: line(40).optional(),
})

const note = z.strictObject({
  kind: z.enum(NOTE_KINDS),
  title: line(60),
  items: z.array(z.strictObject({ text: line(L.text), amount: line(60).optional(), open: z.boolean().optional(), when: line(40).optional(), platform: platform.optional() })).max(L.items).optional(),
  groups: z.array(z.strictObject({ name: line(60), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() })).max(L.groups).optional(),
})

export const personBlock = z.strictObject({
  type: z.literal(PERSON_BLOCK),
  person,
  why: z.strictObject({ title: line(), detail: line(L.text).optional(), action: action.optional() }).optional(),
  gap: line(L.text).optional(),
  facts: z.array(z.strictObject({ icon: z.enum(FACT_ICONS).optional(), text: line(60), status: status.optional() })).max(L.facts).optional(),
  about: z.strictObject({ fields: z.array(z.strictObject({ kind: z.enum(FIELD_KINDS), label: line(40), value: line() })).max(L.fields).optional(), bio: sourced.optional(), post: sourced.optional(), note: line(L.text).optional() }).optional(),
  history: z.strictObject({ summary: line(L.text).optional(), groups: z.array(z.strictObject({ label: line(40), ago: line(40).optional(), items: z.array(historyItem).min(1).max(L.items) })).min(1).max(L.items) }).optional(),
  notes: z.array(note).max(L.notes).optional(),
  sparse: line(L.text).optional(),
  tab: z.enum(['about', 'history', 'notes']).optional(),
})

export const peopleBlock = z.strictObject({
  type: z.literal(PEOPLE_BLOCK),
  title: line(L.name).optional(),
  count: line(40).optional(),
  filters: z.array(z.strictObject({ label: line(40), on: z.boolean().optional() })).max(L.filters).optional(),
  people: z.array(person.extend({ run: line(L.text).optional() })).min(1).max(L.people),
})

export const reachOutBlock = z.strictObject({
  type: z.literal(REACH_OUT_BLOCK),
  title: line(L.name).optional(),
  cards: z.array(z.strictObject({ name: line(L.name), photo: photo.optional(), says: line(L.text), meta: line().optional(), platform: platform.optional(), tag: status.optional(), action: action.optional() })).min(1).max(L.cards),
})

const threadMessage = z.strictObject({ mine: z.boolean().optional(), who: line(L.name).optional(), text: z.string().trim().max(L.quote), when: line(24).optional(), day: line(24).optional(), files: z.array(line(80)).max(6).optional() })
  .refine((m) => m.text.length > 0 || (m.files?.length ?? 0) > 0, 'a message needs text or files')

export const threadFrom = z.strictObject({ platform, account: line(L.name), with: line(L.name), limit: z.number().int().min(1).max(L.messages).optional() })

export const threadBlock = z.strictObject({
  type: z.literal(THREAD_BLOCK),
  person,
  from: threadFrom.optional(),
  messages: z.array(threadMessage).min(1).max(L.messages),
  draft: z.strictObject({ lines: z.array(line(L.text)).min(1).max(L.draftLines), label: line(40).optional(), score: line(40).optional(), pass: z.boolean().optional(), actions: z.array(action).max(3).optional() }).optional(),
  note: line(L.text).optional(),
})
