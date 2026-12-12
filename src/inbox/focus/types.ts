export interface ProcessRow {
  pid: number
  parentPid: number
  name: string
}

export interface FocusRead {
  pid: number
  title: string
  name: string
  processes: ProcessRow[]
}

export interface PickOption {
  id: string
  label: string
}

export interface PickAsk {
  title: string
  body: string
  options: PickOption[]
  fallback: string
  seconds: number
}

export type FocusReader = () => Promise<FocusRead | null>

export type Picker = (ask: PickAsk) => Promise<string>

export const FOCUS_READ_MS = 8_000

export const PICK_GRACE_MS = 15_000

export const PICK_SECONDS_DEFAULT = 12

export const HARNESS_EXES: Readonly<Record<string, string>> = {
  'claude.exe': 'claudeCode',
  'antigravity.exe': 'antigravity',
  'cursor.exe': 'cursor',
  'codex.exe': 'codex',
  'opencode.exe': 'opencode',
  'opencode-desktop.exe': 'opencode',
  'hermes.exe': 'hermes',
  'hermes desktop.exe': 'hermes',
}
