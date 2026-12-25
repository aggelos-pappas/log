import type { Solid } from "./types.ts";

const solidEveryMs = 60;
let last = "";
let dragging = false;

export function holdPointer(held: boolean): void {
  dragging = held;
}

export function reportSolid(): void {
  setInterval(() => {
    const boxes = [...document.querySelectorAll<HTMLElement>("[data-solid]")].map((one): Solid => {
      const { left, top, width, height } = one.getBoundingClientRect();
      return [Math.round(left), Math.round(top), Math.round(width), Math.round(height)];
    }).filter(([, , wide, tall]) => wide > 0 && tall > 0);
    const said = JSON.stringify([boxes, dragging]);
    if (said === last) return;
    last = said;
    void ask("/solid", { boxes, held: dragging }).catch(() => (last = ""));
  }, solidEveryMs);
}

export async function ask<T>(path: string, body?: unknown): Promise<T> {
  const answer = await fetch(path, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(`log could not answer (${answer.status})`);
  return (await answer.json()) as T;
}

export function reportTrouble(): void {
  const tell = (words: unknown): void => void ask("/trouble", { words: String((words as { stack?: string } | null)?.stack ?? words) }).catch(() => null);
  window.addEventListener("error", (event) => tell(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => tell(event.reason));
}
