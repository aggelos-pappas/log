import { between, softStep } from "./globe.ts";
import { chanceOf } from "./lands.ts";
import type { Point } from "./types.ts";

export interface Ring {
  x: number;
  y: number;
  acrossX: number;
  acrossY: number;
}

export interface LensPlaces {
  places: Point[];
  apart: number;
  wide: boolean;
}

export interface Spring {
  at: number;
  speed: number;
}

export const ringPower = 4.2;
export const ringRim = 0.86;
const crowd = 0.55;
const messNear = 0.42;
const messFar = 0.9;
const angles = 72;
const neighbourFall = 1.2;

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

export const ringAt = (ring: Ring, x: number, y: number): number => Math.abs((x - ring.x) / ring.acrossX) ** ringPower + Math.abs((y - ring.y) / ring.acrossY) ** ringPower;

export function follow(spring: Spring, goal: number, seconds: number, rate: number): void {
  const steps = Math.max(1, Math.ceil(seconds / 0.008));
  const step = seconds / steps;
  for (let done = 0; done < steps; done += 1) {
    spring.speed += (-rate * rate * (spring.at - goal) - 2 * rate * spring.speed) * step;
    spring.at += spring.speed * step;
  }
  if (Math.abs(spring.at - goal) < 0.02 && Math.abs(spring.speed) < 0.5) Object.assign(spring, { at: goal, speed: 0 });
}

export function placesFor(count: number, ring: Ring, apart: number): LensPlaces {
  const honeycomb = (grown: number): (Point & { far: number })[] => {
    const wide = { ...ring, acrossX: ring.acrossX * grown, acrossY: ring.acrossY * grown };
    const columns = Math.ceil(wide.acrossX / apart) + 1;
    const rows = Math.ceil(wide.acrossY / (apart * 0.866)) + 1;
    const made: (Point & { far: number })[] = [];
    for (let row = -rows; row <= rows; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        const x = (column + (Math.abs(row) % 2) * 0.5) * apart;
        const y = row * apart * 0.866;
        if (ringAt(wide, wide.x + x, wide.y + y) >= ringRim) continue;
        const angle = Math.atan2(y, x);
        const coast = 1 + 0.07 * Math.sin(3 * angle + 0.8) + 0.05 * Math.sin(5 * angle + 2.1) + 0.03 * Math.sin(8 * angle + 4);
        made.push({ x, y, far: Math.hypot(x, y / Math.max(0.6, ring.acrossY / ring.acrossX)) / coast });
      }
    }
    return made;
  };
  let spots = honeycomb(1);
  const wide = spots.length < count;
  for (let grown = Math.sqrt(count / Math.max(1, spots.length)) * 1.04 + 0.04; spots.length < count; grown *= 1.05) spots = honeycomb(grown);
  spots.sort((left, right) => left.far - right.far);
  const chance = chanceOf(`lens:${count}`);
  const rim = ringRim ** (1 / ringPower);
  return {
    apart,
    wide,
    places: Array.from({ length: count }, (_, index) => {
      const spot = spots[index];
      const reach = between(ringAt(ring, ring.x + spot.x, ring.y + spot.y) ** (1 / ringPower) / rim, 0, 1);
      const squeeze = !wide && reach > 1e-6 ? mix(reach, Math.sin((reach * Math.PI) / 2), crowd) / reach : 1;
      const mess = apart * mix(messNear, wide ? (messNear + messFar) / 2 : messFar, reach * reach) * (index ? 1 : 0);
      return { x: spot.x * squeeze + (chance() - 0.5) * mess, y: spot.y * squeeze + (chance() - 0.5) * mess };
    }),
  };
}

export function rimFrom(ring: Ring, x: number, y: number): Float32Array {
  const reach = new Float32Array(angles);
  for (let index = 0; index < angles; index += 1) {
    const angle = (index / angles) * 2 * Math.PI;
    let near = 0;
    let far = 3 * Math.max(ring.acrossX, ring.acrossY);
    for (let step = 0; step < 16; step += 1) {
      const middle = (near + far) / 2;
      if (ringAt(ring, ring.x + x + Math.cos(angle) * middle, ring.y + y + Math.sin(angle) * middle) < ringRim) near = middle;
      else far = middle;
    }
    reach[index] = Math.max(1, near);
  }
  return reach;
}

export function spherized(rim: Float32Array, eye: Point, place: Point, depth: number): Point & { grown: number } {
  const awayX = place.x - eye.x;
  const awayY = place.y - eye.y;
  const away = Math.hypot(awayX, awayY);
  if (depth <= 0 || away < 1e-6) return { ...place, grown: depth > 0 ? depth + 1 : 1 };
  const angle = ((Math.atan2(awayY, awayX) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * angles;
  const index = Math.floor(angle) % angles;
  const edge = mix(rim[index], rim[(index + 1) % angles], angle - Math.floor(angle));
  if (away >= edge) return { ...place, grown: 1 / Math.sqrt(depth + 1) };
  const share = away / edge;
  const pushed = ((depth + 1) * share) / (depth * share + 1);
  return { x: eye.x + (awayX / away) * pushed * edge, y: eye.y + (awayY / away) * pushed * edge, grown: (depth + 1) / (depth * share + 1) ** neighbourFall };
}

export function nextToward(places: readonly Point[], from: number, toward: Point, reach: number): number | null {
  const start = places[from];
  const length = Math.hypot(toward.x, toward.y);
  if (!start || length < 1e-6) return null;
  let found: number | null = null;
  let best = Infinity;
  places.forEach((place, index) => {
    const acrossX = place.x - start.x;
    const acrossY = place.y - start.y;
    const away = Math.hypot(acrossX, acrossY);
    if (index === from || away < 1e-6 || away > reach) return;
    const straight = (acrossX * toward.x + acrossY * toward.y) / (away * length);
    if (straight < 0.55) return;
    const cost = away / (straight * straight);
    if (cost < best) {
      best = cost;
      found = index;
    }
  });
  return found;
}

export const fallOff = (ring: Ring, x: number, y: number, from: number, over: number): number => softStep((ringAt(ring, x, y) - from) / over);
