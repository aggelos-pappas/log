const sentWords: Readonly<Record<string, string>> = { image: "Sent a picture", video: "Sent a video", gif: "Sent a GIF", audio: "Sent a voice note", file: "Sent a file" };
const placeholderWords: Readonly<Record<string, string>> = { generic_xma: "Shared something", xma_clip: "Shared a reel", xma_story_share: "Shared a story", raven_media: "Sent a photo or video to view once", animated_media: "Sent a GIF", video_call_event: "Video call", action_log: "Did something in the chat", media: "Sent a photo or video", link: "Sent a link" };

export function spokenWords(text: string, sent: string | null): string {
  const flat = text.trim();
  const placeholder = /^\((\w+)\)$/.exec(flat)?.[1];
  if (placeholder) return placeholderWords[placeholder] ?? "Sent something";
  return flat || (sent ? (sentWords[sent] ?? "Sent something") : "");
}
