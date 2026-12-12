import { spawn } from 'node:child_process'
import type { ChildProcessWithoutNullStreams } from 'node:child_process'

export class WorkerUnavailable extends Error {
  readonly code = 'describerUnavailable'
}

export type Launch = (command: string, args: string[], options: { windowsHide: boolean; env: NodeJS.ProcessEnv }) => ChildProcessWithoutNullStreams

export const defaultLaunch: Launch = (command, args, options) => spawn(command, args, { ...options, windowsHide: true })

export interface LineWorker {
  ask(request: unknown, ms: number): Promise<Record<string, unknown>>
  stop(): void
}

export function lineWorker(name: string, command: string, args: string[], env: NodeJS.ProcessEnv, startMs: number, launch: Launch = defaultLaunch): LineWorker {
  let child: ChildProcessWithoutNullStreams | null = null
  let starting: Promise<void> | null = null
  let buffer = ''
  let stderr = ''
  const waiting: ((line: string) => void)[] = []
  const nextLine = (ms: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const onLine = (line: string) => {
        clearTimeout(timer)
        resolve(line)
      }
      const timer = setTimeout(() => {
        const at = waiting.indexOf(onLine)
        if (at >= 0) waiting.splice(at, 1)
        reject(new WorkerUnavailable(`describerUnavailable: ${name} gave no answer in ${Math.round(ms / 1000)} s`))
      }, ms)
      waiting.push(onLine)
    })
  const retire = () => {
    const which = child
    child = null
    starting = null
    buffer = ''
    if (!which) return
    which.stdin.end()
    which.kill()
  }
  const launchChild = async () => {
    const spawned = launch(command, args, { windowsHide: true, env: { ...process.env, ...env, PYTHONIOENCODING: 'utf-8' } })
    child = spawned
    spawned.stdout.setEncoding('utf8')
    spawned.stdout.on('data', (chunk: string) => {
      if (child !== spawned) return
      buffer += chunk
      let at = buffer.indexOf('\n')
      while (at >= 0) {
        const line = buffer.slice(0, at).trim()
        buffer = buffer.slice(at + 1)
        if (line.startsWith('{')) waiting.shift()?.(line)
        at = buffer.indexOf('\n')
      }
    })
    spawned.stderr.setEncoding('utf8')
    spawned.stderr.on('data', (chunk: string) => {
      stderr = (stderr + chunk).slice(-4_000)
    })
    spawned.on('error', () => {
      if (child === spawned) waiting.shift()?.(JSON.stringify({ ok: false, error: `${name} could not start: ${stderr.slice(-300)}` }))
    })
    spawned.on('exit', (code) => {
      if (child !== spawned) return
      child = null
      starting = null
      while (waiting.length) waiting.shift()?.(JSON.stringify({ ok: false, error: `${name} stopped (code ${code ?? 'null'}): ${stderr.trim().split('\n').slice(-3).join(' | ').slice(-400)}` }))
    })
    const ready = JSON.parse(await nextLine(startMs).catch((error) => (retire(), Promise.reject(error)))) as { ok: boolean; error?: string }
    if (!ready.ok) {
      retire()
      throw new WorkerUnavailable(`describerUnavailable: ${name} did not load: ${ready.error ?? 'no reason given'}`)
    }
  }
  return {
    async ask(request, ms) {
      await (starting ??= launchChild())
      const asking = child
      if (!asking) throw new WorkerUnavailable(`describerUnavailable: ${name} stopped before it was asked`)
      const asked = nextLine(ms)
      asking.stdin.write(`${JSON.stringify(request)}\n`)
      try {
        return JSON.parse(await asked) as Record<string, unknown>
      } catch (error) {
        retire()
        throw error
      }
    },
    stop: retire,
  }
}
