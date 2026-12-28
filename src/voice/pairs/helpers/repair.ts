import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getState, putState } from '../../../storage/state/index'

const REPO = resolve(fileURLToPath(new URL('../../../..', import.meta.url)))

export const VOICE_REPAIR_GRACE_MS = 2 * 60 * 60_000

export const voiceRepairDeps: { now: () => number; start: () => void } = {
  now: () => Date.now(),
  start: () => {
    const child = spawn('bun', [join(REPO, 'bin', 'log.ts'), 'voice', 'index'], { cwd: REPO, detached: true, stdio: 'ignore', windowsHide: true, env: process.env })
    child.on('error', () => undefined)
    child.unref()
  },
}

export function repairVoiceIndex(problem: string, say: (line: string) => void = () => undefined): boolean {
  const broken = `the index of the owner's past replies is broken (${problem}), so drafts aren't compared with his other chats`
  if (process.env.LOG_VOICE_REPAIR === 'off') {
    say(`voice: ${broken}; rebuild it with \`log voice index\``)
    return false
  }
  const now = voiceRepairDeps.now()
  const started = getState<{ at: number }>('voiceIndexRepair', 'owner')
  if (started && now - started.updatedAt < VOICE_REPAIR_GRACE_MS) {
    say(`voice: ${broken}; a rebuild was started ${Math.round((now - started.updatedAt) / 60_000)} min ago`)
    return false
  }
  putState('voiceIndexRepair', 'owner', { at: now }, now)
  voiceRepairDeps.start()
  say(`voice: ${broken}; \`log voice index\` is rebuilding it in the background`)
  return true
}
