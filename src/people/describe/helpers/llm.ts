import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { localRunAttrs, modelByKey } from '../../../models/manifest/index'
import { timed } from '../../../observability/timing/index'
import { placeOf } from '../../../models/store/index'
import { findRunner } from '../../../models/store/helpers/effects'
import { LLM_ASK_MS, LLM_CONTEXT, LLM_MAX_TOKENS, LLM_MODEL_KEY, LLM_START_MS, RUNTIME_MODEL_KEY, UNKNOWN_ROLE } from '../types'
import type { DescriberConfig, Labeller, LlmAnswer } from '../types'
import { modelHashOf } from './classifier'
import { WorkerUnavailable } from './workers'

const STRING = '"\\"" ( [^"\\\\\\x7F\\x00-\\x1F] | "\\\\" ["\\\\/bfnrt] ){0,200} "\\""'

export function grammarOf(config: DescriberConfig): string {
  const roles = [...Object.keys(config.labels), UNKNOWN_ROLE].map((r) => `"\\"${r}\\""`).join(' | ')
  const fields = Object.keys(config.extract).map((f) => ` "," ws "\\"${f}\\":" ws nullable`).join('')
  return [
    `root ::= "{" ws "\\"evidence\\":" ws string "," ws "\\"role\\":" ws role${fields} ws "}"`,
    `role ::= ${roles}`,
    'nullable ::= string | "null"',
    `string ::= ${STRING}`,
    'ws ::= [ \\t\\n]?',
  ].join('\n')
}

export function promptOf(config: DescriberConfig): string {
  return [
    'You read one social media bio and say who this person is.',
    'First, evidence: copy the exact words from the bio that say what they do, word for word. Never write words that are not in the bio.',
    'Then, role: the one label below that those words show. If the words do not clearly show one of them, answer unknown.',
    ...Object.entries(config.labels).map(([name, text]) => `- ${name}: ${text}`),
    `- ${UNKNOWN_ROLE}: none of these fit, or the bio does not say`,
    ...Object.entries(config.extract).map(([name, text]) => `${name}: ${text}, copied from the bio, or null.`),
    'Answer with the JSON object only.',
  ].join('\n')
}

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim()

export function quoteIn(quote: string | null | undefined, text: string): boolean {
  const q = flat(quote ?? '')
  return q.length > 0 && flat(text).includes(q)
}

export function answerOf(raw: string, config: DescriberConfig): LlmAnswer | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const role = String(parsed.role ?? '')
    if (role !== UNKNOWN_ROLE && !(role in config.labels)) return null
    const extracted: Record<string, string> = {}
    for (const field of Object.keys(config.extract)) {
      const value = parsed[field]
      if (typeof value === 'string' && value.trim()) extracted[field] = value.trim()
    }
    return { role, extracted, evidence: String(parsed.evidence ?? '') }
  } catch {
    return null
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })
}

export function llamaPaths(): { server: string | null; gguf: string | null } {
  const runtime = modelByKey(RUNTIME_MODEL_KEY)
  const model = modelByKey(LLM_MODEL_KEY)
  const runtimeDir = placeOf(runtime)
  const modelDir = placeOf(model)
  return { server: process.env.LOG_LLAMA_SERVER?.trim() || (runtimeDir && runtime.runs ? findRunner(runtimeDir, runtime.runs) : null), gguf: modelDir ? join(modelDir, model.files[0].path) : null }
}

export function llamaLabeller(threads: number, paths: { server: string | null; gguf: string | null } = llamaPaths()): Labeller {
  if (!paths.server || !paths.gguf) throw new WorkerUnavailable('describerUnavailable: llama-server or the describe model is not here; log models --fetch fetches both')
  let child: ChildProcess | null = null
  let base = ''
  let starting: Promise<void> | null = null
  let stderr = ''
  const start = async () => {
    const port = await freePort()
    base = `http://127.0.0.1:${port}`
    const args = ['-m', paths.gguf!, '--host', '127.0.0.1', '--port', String(port), '--threads', String(threads), '--threads-batch', String(threads), '-c', String(LLM_CONTEXT), '-np', '1', '--no-webui', '--reasoning-budget', '0', '--seed', '0']
    const spawned = spawn(paths.server!, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    child = spawned
    spawned.stderr?.setEncoding('utf8')
    spawned.stderr?.on('data', (chunk: string) => {
      stderr = (stderr + chunk).slice(-4_000)
    })
    const until = Date.now() + LLM_START_MS
    while (Date.now() < until) {
      if (spawned.exitCode !== null) throw new WorkerUnavailable(`describerUnavailable: llama-server stopped (code ${spawned.exitCode}): ${stderr.trim().split('\n').slice(-3).join(' | ').slice(-400)}`)
      const healthy = await fetch(`${base}/health`).then((r) => r.ok).catch(() => false)
      if (healthy) return
      await Bun.sleep(250)
    }
    throw new WorkerUnavailable(`describerUnavailable: llama-server was not ready in ${Math.round(LLM_START_MS / 1000)} s`)
  }
  const stop = () => {
    child?.kill()
    child = null
    starting = null
  }
  return {
    model: `llm@${modelHashOf(LLM_MODEL_KEY)}`,
    async ask(bio: string, config: DescriberConfig) {
      await (starting ??= start().catch((error) => (stop(), Promise.reject(error))))
      const started = performance.now()
      const response = await timed('inference', () => fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(LLM_ASK_MS),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: promptOf(config) },
            { role: 'user', content: bio },
          ],
          temperature: 0,
          top_k: 1,
          seed: 0,
          max_tokens: LLM_MAX_TOKENS,
          grammar: grammarOf(config),
          chat_template_kwargs: { enable_thinking: false },
        }),
      }), localRunAttrs(modelByKey(LLM_MODEL_KEY).id))
      const ms = performance.now() - started
      if (!response.ok) throw new WorkerUnavailable(`describerUnavailable: llama-server answered HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`)
      const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
      const raw = body.choices?.[0]?.message?.content ?? ''
      return { answer: answerOf(raw, config), ms, raw }
    },
    stop,
  }
}
