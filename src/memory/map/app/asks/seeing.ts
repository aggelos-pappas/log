import { api } from "../api.ts";
import type { MapSeeing } from "./types.ts";

const tellAfterMs = 700;
let now: MapSeeing = { title: "The log Map", path: [], cards: [] };
let telling = 0;
let told = "";

export const seeingNow = (): MapSeeing => now;

export function showing(next: MapSeeing): void {
  now = next;
  window.clearTimeout(telling);
  telling = window.setTimeout(() => {
    const words = JSON.stringify(now);
    if (words === told) return;
    told = words;
    void api("/api/seeing", { method: "POST", body: now }).catch(() => {
      told = "";
    });
  }, tellAfterMs);
}
