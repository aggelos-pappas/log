import { detect } from '../../../../vendor/claudeArtifactDetector/src/artifacts'
import { STATISTICAL_NOTE } from './types'
import type { WatermarkFinding, WatermarkReading } from './types'

const DASHES = 'Em dashes'
const DASH_AS_PUNCTUATION = /—|(?<=\s)(?:–|--)(?=\s)/g

function dashesIn(text: string): WatermarkFinding[] {
  const count = text.match(DASH_AS_PUNCTUATION)?.length ?? 0
  return count ? [{ kind: 'dash', label: DASHES, count, deterministic: true }] : []
}

export function watermarkReadingOf(text: string): WatermarkReading {
  const visible = detect(text).filter((f) => f.label !== DASHES).map((f) => ({ kind: f.kind, label: f.label, count: f.count, deterministic: f.deterministic }))
  const findings = [...visible, ...dashesIn(text)]
  const level = findings.some((f) => f.deterministic) ? 'artifacts' : findings.length ? 'stylistic' : 'clean'
  return { level, findings, statistical: 'unknown', note: STATISTICAL_NOTE }
}

export function watermarkLine(reading: WatermarkReading): string {
  const found = reading.findings.map((f) => `${f.label} ×${f.count}`).join(', ')
  const head = reading.level === 'clean' ? 'clean: no hidden characters, pasted Claude markup or AI punctuation' : reading.level === 'artifacts' ? `ARTIFACTS: ${found}` : `stylistic only: ${found}`
  return `watermark ${head}; Claude's statistical watermark: unknown (no public detector)`
}
