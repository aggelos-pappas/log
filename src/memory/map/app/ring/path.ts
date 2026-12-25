import { between, easeInOut, easeOut, mix } from "./ease.ts";
import type { RingPlace, RingPose, RingTrip, RingView } from "./types.ts";

export const front = Math.PI / 2;
const cameraDistance = 1840;
const ringDepth = 1130;
const ringShare = 0.34;
const ringCardSize = 0.62;
const deckTilt = 1.05;
const pairTilt = 1.28;
const spinPerMs = 0.00032;
const bornMs = 900;
const pairMs = 1100;
const deckWaitMs = 260;
const deckMs = 980;
const leaveMs = 900;
const collapseMs = 600;
const speedWindowMs = 1000 / 30;
const mostBlur = 7;
const behindArriving = 10000;
const badgeFrom = 0.96;

export function collapseEnd(trip: RingTrip): number {
  return trip.collapseAt + collapseMs;
}

export function tripMs(trip: RingTrip): number {
  if (trip.kind === "leave") return Math.max(leaveMs, collapseEnd(trip));
  return trip.few ? pairMs : deckWaitMs + deckMs;
}

export function placeAt(trip: RingTrip, elapsed: number): RingPlace {
  const now = Math.max(0, elapsed - trip.delay);
  const { from } = trip;
  const spun = trip.few ? 0 : trip.turn * spinPerMs * now;
  if (trip.kind === "arrive") {
    const born = mix(from.born, 1, easeOut(between(now, 0, bornMs)));
    const settled = easeInOut(trip.few ? between(now, 0, pairMs) : between(now, deckWaitMs, deckWaitMs + deckMs));
    const turned = trip.few ? settled : easeOut(between(now, 0, bornMs));
    return { rest: mix(from.rest, 1, settled), angle: mix(from.angle, trip.angleTo, turned) + spun, born };
  }
  const left = easeInOut(between(now, 0, leaveMs));
  const gone = easeInOut(between(now, trip.collapseAt, collapseEnd(trip)));
  return { rest: from.rest * (1 - left), angle: mix(from.angle, trip.angleTo, left) + spun, born: from.born * (1 - gone) };
}

interface Spot {
  x: number;
  y: number;
  depth: number;
  size: number;
}

function spotOf(trip: RingTrip, place: RingPlace, view: RingView): Spot {
  const tilt = trip.few ? pairTilt : deckTilt;
  const reach = ((cameraDistance + ringDepth) / cameraDistance) * Math.min(view.width * ringShare, view.height * 0.62);
  const radius = trip.few ? reach : reach * place.born;
  return { x: Math.cos(place.angle) * radius, y: Math.sin(place.angle) * radius * Math.cos(tilt), depth: ringDepth - Math.sin(place.angle) * radius * Math.sin(tilt), size: ringCardSize };
}

function projected(trip: RingTrip, elapsed: number, restX: number, restY: number, view: RingView): Omit<RingPose, "blur"> {
  const place = placeAt(trip, elapsed);
  const spot = spotOf(trip, place, view);
  const homeX = restX - view.width / 2;
  const homeY = restY - view.height / 2;
  const depth = mix(spot.depth, 0, place.rest);
  const near = cameraDistance / (cameraDistance + depth);
  const passes = trip.few && view.out > 0;
  const passed = passes ? (1 - place.rest) ** 1.4 * view.width * view.out * (trip.kind === "leave" ? -trip.turn : trip.turn) : 0;
  const born = passes ? 1 : place.born;
  const x = mix(spot.x, homeX, place.rest) * near + passed;
  const y = mix(spot.y, homeY, place.rest) * near;
  return { offsetX: x - homeX, offsetY: y - homeY, scale: Math.max(0.0001, mix(spot.size, 1, place.rest) * near * born), order: -depth - (trip.kind === "leave" && !trip.few ? behindArriving : 0), opacity: Math.min(1, born * 1.4), badge: between(place.rest, badgeFrom, 1) };
}

export function poseAt(trip: RingTrip, restX: number, restY: number, view: RingView): RingPose {
  const now = projected(trip, trip.elapsed, restX, restY, view);
  if (!trip.few) return { ...now, blur: 0 };
  const before = projected(trip, trip.elapsed - speedWindowMs, restX, restY, view);
  return { ...now, blur: Math.min(mostBlur, Math.hypot(now.offsetX - before.offsetX, now.offsetY - before.offsetY) * 0.05) };
}
