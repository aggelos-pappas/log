import type { MapStart } from "./apiTypes.ts";

export interface OpeningWatch {
  landed: () => void;
  failed: (words: string, again: () => void) => void;
}

let given: MapStart | null = null;
let watch: OpeningWatch | null = null;

export function watchOpening(next: OpeningWatch): void {
  watch = next;
}

export function openingLanded(): void {
  watch?.landed();
  watch = null;
}

export function openingFailed(words: string, again: () => void): boolean {
  watch?.failed(words, again);
  return watch !== null;
}

export function aroundPath(opening: object): string {
  const asked = new URLSearchParams();
  for (const [key, value] of Object.entries(opening)) if (typeof value === "string" && value) asked.set(key, value);
  return `/api/cards/around?${asked}`;
}

export function startWith(next: MapStart): void {
  given = next;
}

export function askedStart(): MapStart {
  if (given) return given;
  const asked = new URLSearchParams(location.search);
  return { find: asked.get("find"), person: asked.get("person"), chatId: asked.get("chatId"), screen: asked.get("screen"), map: asked.has("map"), connect: asked.get("connect") ? { platform: asked.get("connect")!, account: asked.get("account") } : null, theme: asked.get("theme") === "dark" ? "dark" : "light" };
}

export function showAddress(address: string): void {
  if (!given) history.replaceState(null, "", address);
}
