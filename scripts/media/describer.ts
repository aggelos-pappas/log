import { join } from 'node:path'
import { assemblyAiTranscriber, loadDescriber, runDescriber } from '../../src/media/describer/index'
import { assemblyAiKey, createAssemblyAiClient } from '../../src/media/voiceNotes/client'
import { noteDescriberEnd } from '../../src/media/voiceQueue/helpers/health'
import { describerCodeStamp } from '../../src/inbox/watch/index'
import { JINA_DIMENSIONS, JINA_EMBED_MODEL, jinaEmbedder } from '../../src/voice/aiTells/index'

const CODE_CHECK_MS = 30_000
let stopping = false
const log = (line: string) => console.error(`${new Date().toISOString()} ${line}`)
const embedder = process.env.JINA_API_KEY ? jinaEmbedder() : null
if (!embedder) log('media describer: JINA_API_KEY is not set, so descriptions are stored without their vector')
const key = assemblyAiKey()
if (!key) log('media describer: no AssemblyAI key, so a video is described from its scenes without its sound and voice notes wait')
const transcriber = key ? assemblyAiTranscriber(createAssemblyAiClient({ key })) : null
const crashed = (error: unknown): never => {
  const reason = error instanceof Error ? error.message : String(error)
  log(`media describer: stopped by an error: ${reason}`)
  try {
    noteDescriberEnd(reason)
  } catch {}
  process.exit(1)
}
process.on('uncaughtException', crashed)
process.on('unhandledRejection', crashed)
const repo = join(import.meta.dir, '..', '..')
const startedWith = describerCodeStamp(repo)
let newest = startedWith
setInterval(() => {
  const now = describerCodeStamp(repo)
  if (now !== startedWith && now === newest && !stopping) {
    stopping = true
    log("media describer: log's code changed, so this one stops and a new one goes on")
  }
  newest = now
}, CODE_CHECK_MS).unref()
const run = await runDescriber({ stopped: () => stopping, voiceNotes: { client: () => createAssemblyAiClient({ key: assemblyAiKey() }), log }, load: async () => [await loadDescriber()], transcriber, ...(embedder ? { embed: (texts: string[]) => embedder.embed(texts), embedModel: { model: JINA_EMBED_MODEL, dimensions: JINA_DIMENSIONS } } : {}), log }).catch(crashed)
log(run.ok ? `media describer: stopped after describing ${run.described}` : `media describer: ${run.reason}`)
process.exit(run.ok ? 0 : 1)
