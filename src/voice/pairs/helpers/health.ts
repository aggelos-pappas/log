import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const VOICE_WHOLE_SHARE = 0.9

const VECTOR_POINTERS = ['manifest.json', 'pairs/pairs.state', 'wording/wording.state']

function readable(path: string): boolean {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) !== null
  } catch {
    return false
  }
}

export function voiceVectorsProblem(dir: string): string | null {
  if (!existsSync(join(dir, 'pairs.json'))) return null
  const torn = VECTOR_POINTERS.find((name) => !readable(join(dir, 'vectors', name)))
  return torn ? `vectors/${torn} is ${existsSync(join(dir, 'vectors', torn)) ? 'unreadable' : 'missing'}` : null
}

export function voiceIndexProblem(dir: string): string | null {
  if (!existsSync(join(dir, 'pairs.json'))) return null
  return readable(join(dir, 'pairs.json')) ? voiceVectorsProblem(dir) : 'pairs.json is unreadable'
}

export function shortIndexProblem(held: { pairs: number; wording: number }, wanted: { pairs: number; wording: number }): string | null {
  const short = (['pairs', 'wording'] as const).find((name) => held[name] < wanted[name] * VOICE_WHOLE_SHARE)
  return short ? `${short} holds ${held[short]} of ${wanted[short]} vectors` : null
}

export function tornVectors(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code ?? '')
  return code.startsWith('CORRUPT') || code === 'COLLECTION_NOT_FOUND'
}

export function voiceIndexNotice(dir: string): string | null {
  const problem = voiceVectorsProblem(dir)
  return problem ? `log-cli voice: the index of the owner's past replies is broken (${problem}), so drafts aren't compared with his other chats. The next voice gate or index pass rebuilds it, or \`log voice index\` does it now.` : null
}
