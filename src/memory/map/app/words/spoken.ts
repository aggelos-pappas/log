import { placeholderWords } from "../../../../media/livePicture/helpers.ts";

const sentWords: Readonly<Record<string, string>> = { image: "Sent a picture", video: "Sent a video", gif: "Sent a GIF", audio: "Sent a voice note", file: "Sent a file" };

export function spokenWords(text: string, sent: string | null): string {
  const flat = text.trim();
  return placeholderWords(flat) ?? (flat || (sent ? (sentWords[sent] ?? "Sent something") : ""));
}
