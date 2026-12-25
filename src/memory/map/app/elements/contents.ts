import { CONTENTS_PATH } from "../../../../media/content/types.ts";
import type { SentContent } from "../../../../media/content/types.ts";
import { api } from "../api.ts";

const gatherMs = 24;
const atOnce = 12;
const asked = new Map<string, Promise<SentContent | null>>();
let waiting: Map<string, (content: SentContent | null) => void> | null = null;

async function send(): Promise<void> {
  const all = [...(waiting ?? [])];
  waiting = null;
  while (all.length) {
    const some = all.splice(0, atOnce);
    const { contents } = await api<{ contents: Record<string, SentContent | null> }>(CONTENTS_PATH, { method: "POST", body: { keys: some.map(([key]) => key) } }).catch(() => ({ contents: {} as Record<string, SentContent | null> }));
    for (const [key, done] of some) done(contents[key] ?? null);
  }
}

export function contentSoon(key: string): Promise<SentContent | null> {
  const known = asked.get(key);
  if (known) return known;
  const answer = new Promise<SentContent | null>((resolve) => {
    if (!waiting) {
      waiting = new Map();
      setTimeout(() => void send(), gatherMs);
    }
    waiting.set(key, resolve);
  });
  asked.set(key, answer);
  void answer.then((content) => (content && !content.thin) || asked.delete(key));
  return answer;
}
