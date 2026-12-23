import { front, placeAt, poseAt, tripMs } from "./path.ts";
import { askedStart } from "../start.ts";
import type { RingPlace, RingPose, RingTrip, RingTurn, RingView } from "./types.ts";

export type { RingPose, RingTurn } from "./types.ts";

const fewCards = 2;
const pairStaggerMs = 80;
const deckStaggerMs = 34;
const pairStart = 1.95;
const pairSpread = 0.5;
const pairLeave = 2.3;
const deckSpiral = 1.6;
const collapseAfterMs = 280;

const trips = new Map<HTMLElement, RingTrip>();
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const passesEdge = 0.68;
const longestStep = 260;
const view = (): RingView => ({ width: window.innerWidth, height: window.innerHeight, out: askedStart().ground ? passesEdge : 0 });

function start(element: HTMLElement, trip: Omit<RingTrip, "elapsed" | "seenAt" | "finish">): Promise<boolean> {
  trips.get(element)?.finish(false);
  return new Promise((finish) => trips.set(element, { ...trip, elapsed: 0, seenAt: performance.now(), finish }));
}

function heldPlace(element: HTMLElement): RingPlace | null {
  const trip = trips.get(element);
  return trip ? placeAt(trip, trip.elapsed) : null;
}

function nearestFront(angle: number): number {
  return front + Math.round((angle - front) / (Math.PI * 2)) * Math.PI * 2;
}

function seatAngle(index: number, count: number): number {
  return (index / count) * Math.PI * 2 - front;
}

export function arrive(elements: readonly HTMLElement[], turn: RingTurn, delay = 0): Promise<boolean[]> {
  if (calm.matches) {
    elements.forEach(forgetRing);
    return Promise.resolve(elements.map(() => true));
  }
  const few = elements.length <= fewCards;
  return Promise.all(elements.map((element, index) => {
    const held = heldPlace(element);
    const angleTo = few ? (held ? nearestFront(held.angle) : front) : seatAngle(index, elements.length);
    const from = held ?? { rest: 0, born: 0, angle: angleTo - turn * (few ? pairStart + index * pairSpread : deckSpiral) };
    return start(element, { kind: "arrive", delay: held ? 0 : delay + index * (few ? pairStaggerMs : deckStaggerMs), from, angleTo, few, turn, collapseAt: 0 });
  }));
}

export function leave(elements: readonly HTMLElement[], turn: RingTurn, held = false): Promise<boolean[]> {
  if (calm.matches) return Promise.resolve(elements.map(() => true));
  const few = elements.length <= fewCards;
  return Promise.all(elements.map((element, index) => {
    const now = heldPlace(element);
    const angle = now?.angle ?? (few ? front - turn * index * pairSpread : seatAngle(index, elements.length));
    return start(element, { kind: "leave", delay: index * (few ? pairStaggerMs : deckStaggerMs) * (now ? 0 : 1), from: now ?? { rest: 1, born: 1, angle }, angleTo: few ? angle + turn * pairLeave : angle, few, turn, collapseAt: held ? Infinity : collapseAfterMs });
  }));
}

export function letGo(): void {
  for (const trip of trips.values()) if (trip.collapseAt === Infinity) trip.collapseAt = Math.max(collapseAfterMs, trip.elapsed - trip.delay);
}

export function forgetRing(element: HTMLElement): void {
  trips.get(element)?.finish(false);
  trips.delete(element);
}

export function inRing(element: HTMLElement): boolean {
  return trips.has(element);
}

export function ringPose(element: HTMLElement, restX: number, restY: number): RingPose | null {
  const trip = trips.get(element);
  return trip ? poseAt(trip, restX, restY, view()) : null;
}

export function tickRing(now: number): boolean {
  if (!trips.size) return false;
  for (const [element, trip] of trips) {
    trip.elapsed += Math.min(longestStep, Math.max(0, now - trip.seenAt));
    trip.seenAt = now;
    if (trip.elapsed < trip.delay + tripMs(trip)) continue;
    trip.finish(true);
    if (trip.kind !== "leave") trips.delete(element);
  }
  return true;
}
