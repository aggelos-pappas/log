import { readTranscript, transcribeBytes } from '../../voiceNotes/helpers/store'
import type { AssemblyAiClient, Transcript } from '../../voiceNotes/types'
import type { Speech, Transcriber } from '../types'

const speechOf = (transcript: Transcript, model: string): Speech => ({ text: transcript.text, words: (transcript.words ?? []).map((w) => ({ text: w.text, start: w.start, end: w.end })), model })

export function assemblyAiTranscriber(client: AssemblyAiClient): Transcriber {
  const model = 'assemblyai'
  return {
    model,
    async transcribe(bytes, name) {
      const answer = await transcribeBytes(bytes, name, client)
      if (!answer.ok) throw new Error(`${answer.code}: ${answer.error}`)
      return speechOf(answer.transcript, model)
    },
  }
}

export function transcriptOfHash(hash: string | null | undefined): Transcript | null {
  if (!hash) return null
  try {
    return readTranscript(hash)
  } catch {
    return null
  }
}
