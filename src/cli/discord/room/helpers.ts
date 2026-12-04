import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { hashOf, readTranscript, transcribeFile } from "../../../media/voiceNotes/index.ts";
import { transcribeDeps } from "../../transcribe/index.ts";

type RoomEvent = Record<string, unknown>;

export function saidIn(file: string): string | null {
  try {
    const kept = readTranscript(hashOf(new Uint8Array(readFileSync(file))));
    return kept ? kept.text.trim() : null;
  } catch {
    return null;
  }
}

let waiting: Promise<void> = Promise.resolve();

export function sayHeard(heard: RoomEvent, tell: (said: RoomEvent) => void): Promise<void> {
  const file = String(heard.file ?? "");
  if (!file) return waiting;
  const said = { kind: "voiceSaid", at: heard.at, room: heard.room, server: heard.server, fromId: heard.fromId, from: heard.from, seconds: heard.seconds, file };
  waiting = waiting.then(async () => {
    const client = transcribeDeps.client();
    if (!client.hasKey) return tell({ ...said, ok: false, detail: "assemblyAiKeyMissing" });
    const answer = await transcribeFile(file, basename(file), client).catch((error: Error) => ({ ok: false as const, code: "transcriptionFailed" as const, status: 0, error: error.message }));
    tell(answer.ok ? { ...said, ok: true, text: answer.transcript.text.trim() } : { ...said, ok: false, detail: `${answer.code}: ${answer.error}` });
  });
  return waiting;
}
