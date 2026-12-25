import { appendLiveLine, liveLogDir } from "../../../../observability/liveLog/index.ts";

const mostKept = 20;
const mostWords = 300;
const wordsOf = (value: unknown): string => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, mostWords);

export function keepTroubles(given: unknown): number {
  const troubles = (Array.isArray(given) ? given : []).slice(0, mostKept).filter((one): one is Record<string, unknown> => Boolean(one) && typeof one === "object");
  for (const { read, trouble, reason, waitedMs, tries, ended } of troubles) {
    const outcome = ended === "gaveUp" ? "gave up" : "then log answered";
    appendLiveLine(liveLogDir(), "mapCards", "err", `a card's read of ${wordsOf(read)} met trouble (${wordsOf(trouble)}) for ${((Number(waitedMs) || 0) / 1000).toFixed(1)} s over ${Number(tries) || 0} tries, ${outcome}. The chat app said: ${wordsOf(reason) || "nothing"}`);
  }
  return troubles.length;
}
