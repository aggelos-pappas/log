import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { llamaPaths } from '../../../people/describe/helpers/llm'
import { MEMORY_TOPICS_LIMITS } from '../types'
import type { TopicNamer } from '../types'

const STOP_WORDS = new Set('a an and are as at be but by can do for from get got has have he her him his how i if in into is it its just like me my no not of on or our out so that the their them then there they this to up was we were what when which who will with you your yeah yes ok okay lol im ill dont thats its gonna wanna she hers us they all also any about able actually agreed absolutely keep going make made making set use get getting lad mate bro man dude cuh sure soon today tomorrow now then here there thing things stuff really very much more some would could should can will want need let know think see say said told tell sound right good great nice cool well even still just'.split(' '))

export function wordsName(samples: readonly string[]): string {
  const counts = new Map<string, number>()
  for (const sample of samples) {
    for (const word of new Set(sample.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [])) {
      if (!STOP_WORDS.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1)
    }
  }
  const [top] = [...counts].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length || a[0].localeCompare(b[0]))
  if (!top || (samples.length > 1 && top[1] < 2)) return 'Other'
  return top[0][0].toUpperCase() + top[0].slice(1)
}

export function cleanName(raw: string): string | null {
  const line = raw.replace(/<[^>]*>/g, ' ').split('\n').map((each) => each.trim()).find(Boolean) ?? ''
  const words = line.replace(/^(name|topic|group|region)\s*:\s*/i, '').replace(/^["'*\-\s]+|["'.*\s]+$/g, '').split(/\s+/).filter(Boolean).slice(0, MEMORY_TOPICS_LIMITS.nameWords)
  while (words.length > 1 && STOP_WORDS.has(words[words.length - 1].toLowerCase())) words.pop()
  const name = words.join(' ').slice(0, MEMORY_TOPICS_LIMITS.nameChars).trim()
  if (!name || !/[a-z]/i.test(name) || name.split(' ').every((word) => STOP_WORDS.has(word.toLowerCase()))) return null
  return name[0].toUpperCase() + name.slice(1)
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

const PROMPTS = {
  topic: 'Each line is something said in chats, after what kind of thing it is. Give the subject they all share as a short folder label of one to three plain words, a noun phrase that reads well on its own, such as Video work, Money owed, Hiring or Server setup. It must fit every line, not just one. Never use a person\'s name, a pronoun, a verb on its own or the word and. Reply with the label only.',
  region: 'Each line is a folder label. Give the wider area they all belong to as a short label of one to three plain words, a noun phrase that reads well on its own. Never use a person\'s name or the word and. Reply with the label only.',
} as const

export function llamaNamer(paths: { server: string | null; gguf: string | null } = llamaPaths()): TopicNamer | null {
  if (!paths.server || !paths.gguf) return null
  let child: ChildProcess | null = null
  let base = ''
  let starting: Promise<boolean> | null = null
  const start = async (): Promise<boolean> => {
    const port = await freePort()
    base = `http://127.0.0.1:${port}`
    const threads = String(MEMORY_TOPICS_LIMITS.threads)
    child = spawn(paths.server!, ['-m', paths.gguf!, '--host', '127.0.0.1', '--port', String(port), '--threads', threads, '--threads-batch', threads, '-c', String(MEMORY_TOPICS_LIMITS.context), '-np', '1', '--no-webui', '--reasoning-budget', '0', '--seed', '0'], { windowsHide: true, stdio: 'ignore' })
    const until = Date.now() + MEMORY_TOPICS_LIMITS.startMs
    while (Date.now() < until) {
      if (child.exitCode !== null) return false
      if (await fetch(`${base}/health`).then((answer) => answer.ok).catch(() => false)) return true
      await new Promise((done) => setTimeout(done, 300))
    }
    return false
  }
  const stop = () => {
    child?.kill()
    child = null
    starting = null
  }
  return {
    async name(samples, kind) {
      if (!(await (starting ??= start()))) return null
      const answer = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(MEMORY_TOPICS_LIMITS.askMs),
        body: JSON.stringify({
          messages: [{ role: 'system', content: PROMPTS[kind] }, { role: 'user', content: samples.map((each) => `- ${each}`).join('\n') }],
          temperature: 0,
          top_k: 1,
          seed: 0,
          max_tokens: MEMORY_TOPICS_LIMITS.maxTokens,
          chat_template_kwargs: { enable_thinking: false },
        }),
      }).catch(() => null)
      if (!answer?.ok) return null
      const body = (await answer.json().catch(() => null)) as { choices?: { message?: { content?: string } }[] } | null
      return cleanName(body?.choices?.[0]?.message?.content ?? '')
    },
    stop,
  }
}
