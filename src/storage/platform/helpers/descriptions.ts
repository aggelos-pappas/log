import type { Database } from 'bun:sqlite'
import { createHash } from 'node:crypto'
import { PEOPLE_ACCOUNT, PEOPLE_PLATFORM } from '../types'
import type { EventInput, EventInsert, PersonDescriptionInput } from '../types'

export function descriptionProblem(input: PersonDescriptionInput): string | null {
  if (!input.platform || !input.subject) return 'a description needs the platform and the person it is about'
  if (!input.role) return 'a description needs a role'
  if (!input.describedBy || !input.configHash || !input.inputHash) return 'a description needs describedBy, configHash and inputHash'
  if (Number.isNaN(Date.parse(input.describedAt))) return `describedAt ${input.describedAt} isn't a time`
  return null
}

export function personDescribedEvent(input: PersonDescriptionInput, at: string): EventInsert {
  const id = createHash('sha1').update([input.platform, input.subject, input.inputHash, input.configHash, input.describedBy].join('|')).digest('hex').slice(0, 20)
  const payload = { platform: input.platform, subject: input.subject, userId: input.userId, handle: input.handle, role: input.role, extracted: { ...input.extracted }, evidence: input.evidence, source: input.source, score: input.score, describedBy: input.describedBy, configHash: input.configHash, inputHash: input.inputHash, describedAt: input.describedAt }
  return { eventId: `pd_${id}`, platform: PEOPLE_PLATFORM, account: PEOPLE_ACCOUNT, conversationId: `${input.platform}:${input.subject}`, type: 'personDescribed', with: '', text: input.evidence ?? '', box: '', payload, sourceAt: input.describedAt, receivedAt: at, source: input.describedBy, known: true }
}

export function derivePersonDescription(handle: Database, event: EventInput): void {
  const p = event.payload
  const platform = String(p.platform ?? '')
  const subject = String(p.subject ?? '')
  const role = String(p.role ?? '')
  if (!platform || !subject || !role) return
  const describedAt = String(p.describedAt ?? event.receivedAt)
  const text = (value: unknown): string | null => (typeof value === 'string' && value ? value : null)
  handle
    .prepare(
      'INSERT INTO personDescriptions (platform, subject, userId, handle, role, extracted, evidence, source, score, describedBy, configHash, inputHash, describedAt, eventId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(platform, subject) DO UPDATE SET userId = COALESCE(excluded.userId, personDescriptions.userId), handle = COALESCE(excluded.handle, personDescriptions.handle), role = excluded.role, extracted = excluded.extracted, evidence = excluded.evidence, source = excluded.source, score = excluded.score, describedBy = excluded.describedBy, configHash = excluded.configHash, inputHash = excluded.inputHash, describedAt = excluded.describedAt, eventId = excluded.eventId WHERE excluded.describedAt >= personDescriptions.describedAt',
    )
    .run(platform, subject, text(p.userId), text(p.handle), role, JSON.stringify(p.extracted && typeof p.extracted === 'object' ? p.extracted : {}), text(p.evidence), String(p.source ?? 'bio'), Number(p.score ?? 0), String(p.describedBy ?? event.source), String(p.configHash ?? ''), String(p.inputHash ?? ''), describedAt, event.eventId)
}
