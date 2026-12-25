import type { PageSpot } from "./types.ts";

const driftX = 5;
const driftY = 7;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const seeds = new Map<HTMLElement, number>();
let dealt = 0;

export function floatCard(element: HTMLElement): void {
  dealt += 1;
  seeds.set(element, dealt * 2.399);
}

export function settleCard(element: HTMLElement): void {
  seeds.delete(element);
}

export function floating(): boolean {
  return seeds.size > 0 && !calm.matches;
}

export function floatOf(element: HTMLElement, now: number, lean: number): PageSpot {
  const seed = seeds.get(element);
  if (seed === undefined) return { x: 0, y: 0 };
  const depth = 1 + Math.sin(seed * 3) * 0.18;
  if (calm.matches) return { x: 0, y: lean };
  return { x: Math.sin(now * 0.00047 + seed) * driftX, y: Math.cos(now * 0.00061 + seed * 1.7) * driftY + lean * depth };
}
