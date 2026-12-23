import type { Point } from "./types.ts";

export interface GlobeCamera {
  x: number;
  y: number;
  scale: number;
}

export interface GlobePoint extends Point {
  turn: number;
  nearer: number;
  shown: number;
}

export const globeShape = { radius: 0.42, bulge: 0.3, reach: 1.34, rimFade: 0.88, rimThin: 0.25 };

const quarter = Math.PI / 2;
const springRate = 7.5;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const between = (value: number, least: number, most: number): number => Math.max(least, Math.min(most, value));

export const softStep = (value: number): number => {
  const at = between(value, 0, 1);
  return at * at * (3 - 2 * at);
};

const rimShown = (turn: number): number => 1 - softStep((turn / quarter - globeShape.rimFade) / (1 - globeShape.rimFade));

export class Globe {
  now: GlobeCamera = { x: 0, y: 0, scale: 1 };
  goal: GlobeCamera = { x: 0, y: 0, scale: 1 };
  rest = 1;
  view = { width: innerWidth, height: innerHeight };
  private speed = { x: 0, y: 0, scale: 0 };
  private center: Point = { x: 0, y: 0 };
  private extent = 1;

  get base(): number {
    return globeShape.radius * Math.min(this.view.width, this.view.height);
  }

  get radius(): number {
    return (this.base * this.now.scale) / this.rest;
  }

  measure(center: Point, extent: number): void {
    this.view = { width: innerWidth, height: innerHeight };
    this.center = center;
    this.extent = Math.max(1, extent);
    const before = this.rest;
    this.rest = (this.base * globeShape.reach) / this.extent;
    this.now.scale *= this.rest / before;
    this.goal.scale *= this.rest / before;
  }

  whole(): GlobeCamera {
    return { ...this.center, scale: this.rest };
  }

  closeTo(center: Point, radius: number): GlobeCamera {
    const turn = between((radius * this.rest) / this.base, 0.05, quarter);
    return { ...center, scale: this.rest * between(0.86 / Math.sin(turn), 1, 5) };
  }

  toScreen(point: Point, camera: GlobeCamera = this.now): GlobePoint {
    const radius = (this.base * camera.scale) / this.rest;
    const acrossX = (point.x - camera.x) * camera.scale;
    const acrossY = (point.y - camera.y) * camera.scale;
    const away = Math.hypot(acrossX, acrossY);
    const turn = Math.min(quarter, away / radius);
    const reach = away ? (radius * Math.sin(turn)) / away : 1;
    return {
      x: this.view.width / 2 + acrossX * reach,
      y: this.view.height / 2 + acrossY * reach,
      turn,
      nearer: (1 - globeShape.bulge) / (1 - globeShape.bulge * Math.cos(turn)),
      shown: away / radius >= quarter ? 0 : rimShown(turn),
    };
  }

  toMap(screen: Point, camera: GlobeCamera = this.now, clampTo = 1): Point | null {
    const radius = (this.base * camera.scale) / this.rest;
    let acrossX = screen.x - this.view.width / 2;
    let acrossY = screen.y - this.view.height / 2;
    let reach = Math.hypot(acrossX, acrossY);
    if (reach >= radius * clampTo) {
      if (clampTo === 1) return null;
      acrossX *= (radius * clampTo) / reach;
      acrossY *= (radius * clampTo) / reach;
      reach = radius * clampTo;
    }
    const spread = reach ? (Math.asin(reach / radius) * radius) / reach : 1;
    return { x: camera.x + (acrossX * spread) / camera.scale, y: camera.y + (acrossY * spread) / camera.scale };
  }

  turnBy(from: Point, to: Point): void {
    const start = this.toMap(from, this.goal, 0.92)!;
    const end = this.toMap(to, this.goal, 0.92)!;
    this.goal = this.kept({ ...this.goal, x: this.goal.x - (end.x - start.x), y: this.goal.y - (end.y - start.y) });
  }

  kept(camera: GlobeCamera): GlobeCamera {
    const awayX = camera.x - this.center.x;
    const awayY = camera.y - this.center.y;
    const away = Math.hypot(awayX, awayY);
    const share = away > this.extent ? this.extent / away : 1;
    return { ...camera, x: this.center.x + awayX * share, y: this.center.y + awayY * share };
  }

  flyTo(camera: GlobeCamera, atOnce = false): void {
    this.goal = { ...camera };
    if (!atOnce && !calm.matches) return;
    this.now = { ...camera };
    this.speed = { x: 0, y: 0, scale: 0 };
  }

  tick(seconds: number): boolean {
    const near = 0.12 / this.now.scale;
    const gapScale = Math.log(this.goal.scale / this.now.scale);
    const resting = Math.abs(this.goal.x - this.now.x) < near && Math.abs(this.goal.y - this.now.y) < near && Math.abs(gapScale) < 0.0004;
    if (resting && Math.abs(this.speed.x) + Math.abs(this.speed.y) < near * 20 && Math.abs(this.speed.scale) < 0.004) {
      const moved = this.now.x !== this.goal.x || this.now.y !== this.goal.y || this.now.scale !== this.goal.scale;
      this.now = { ...this.goal };
      this.speed = { x: 0, y: 0, scale: 0 };
      return moved;
    }
    const steps = Math.max(1, Math.ceil(seconds / 0.008));
    const step = seconds / steps;
    let size = Math.log(this.now.scale);
    const wanted = Math.log(this.goal.scale);
    for (let done = 0; done < steps; done += 1) {
      this.speed.x += ((this.goal.x - this.now.x) * springRate ** 2 - 2 * springRate * this.speed.x) * step;
      this.speed.y += ((this.goal.y - this.now.y) * springRate ** 2 - 2 * springRate * this.speed.y) * step;
      this.speed.scale += ((wanted - size) * springRate ** 2 - 2 * springRate * this.speed.scale) * step;
      this.now.x += this.speed.x * step;
      this.now.y += this.speed.y * step;
      size += this.speed.scale * step;
    }
    this.now.scale = Math.exp(size);
    return true;
  }
}

export function mark(element: HTMLElement, name: string, on: boolean): void {
  if (!on) delete element.dataset[name];
  else if (element.dataset[name] === undefined) element.dataset[name] = "";
}
