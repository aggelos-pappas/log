import { flightsOf, stayingBehind, type Flight } from "./flights.ts";
import type { Growth, GrowthBody, GrowthPose, GrowthRect, GrowthTarget } from "./types.ts";

type Side = "x" | "y" | "width" | "height" | "radius" | "flown";
type Stage = "held" | "into" | "back";
type Sides = Record<Side, number>;

interface Run {
  stage: Stage;
  shell: HTMLElement;
  ground: HTMLElement;
  clip: HTMLElement;
  face: HTMLElement;
  faceSize: { width: number; height: number };
  bare: boolean;
  flights: Flight[];
  stays: HTMLElement[];
  at: Sides;
  speed: Sides;
  goal: Sides;
  target: GrowthTarget;
  seen: number;
  elapsed: number;
  ended: () => void;
}

const pulls: Readonly<Record<Side, { stiffness: number; damping: number }>> = {
  x: { stiffness: 380, damping: 32 },
  y: { stiffness: 380, damping: 32 },
  width: { stiffness: 420, damping: 30 },
  height: { stiffness: 310, damping: 25 },
  radius: { stiffness: 320, damping: 30 },
  flown: { stiffness: 340, damping: 34 },
};
const sides = Object.keys(pulls) as Side[];
const stepMs = 4;
const longestFrameMs = 48;
const settledWithin = 0.35;
const settledSpeed = 6;
const longestMs = 1100;
const oldLeavesMs = 110;
const newComesAfterMs = 70;
const newComesMs = 190;
const wholeFlight = 100;
const behindShell = 0.006;

const frameTime = (): number => Number(document.timeline.currentTime ?? performance.now());
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const share = (elapsed: number, after: number, lasts: number): number => Math.max(0, Math.min(1, (elapsed - after) / lasts));
const easeOut = (part: number): number => 1 - (1 - part) ** 3;

function sidesOf({ left, top, width, height, radius }: GrowthRect, flown: number): Sides {
  return { x: left + width / 2, y: top + height / 2, width, height, radius, flown };
}

export function rectOf(element: Element, radius: number): GrowthRect {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height, radius };
}

function layer(className: string, parent: HTMLElement): HTMLElement {
  const element = document.createElement("div");
  element.className = className;
  parent.append(element);
  return element;
}

export function mountGrowth(card: HTMLElement, radius: number): Growth {
  let run: Run | null = null;
  let last: GrowthRect | null = null;

  function start(stage: Stage, from: GrowthRect, size: { width: number; height: number }, target: GrowthTarget, looks: { cloneNode: (deep: boolean) => unknown } = card): Run {
    stop();
    const shell = layer("condensedGrow", document.documentElement);
    shell.setAttribute("aria-hidden", "true");
    const ground = layer("condensedGround", shell);
    const clip = layer("condensedClip", shell);
    const face = looks.cloneNode(true) as HTMLElement;
    face.tabIndex = -1;
    face.classList.add("condensedGoing");
    face.style.width = `${size.width}px`;
    face.style.height = `${size.height}px`;
    clip.append(face);
    const now = frameTime();
    const at = sidesOf(from, stage === "back" ? wholeFlight : 0);
    const made: Run = { stage, shell, ground, clip, face, faceSize: size, bare: looks !== card, flights: [], stays: [face], at, speed: { x: 0, y: 0, width: 0, height: 0, radius: 0, flown: 0 }, goal: { ...at }, target, seen: now, elapsed: 0, ended: () => undefined };
    run = made;
    paint(made, 0);
    requestAnimationFrame(tick);
    return made;
  }

  function stop(): void {
    const ending = run;
    run = null;
    if (!ending) return;
    for (const { lands } of ending.flights) lands.style.removeProperty("visibility");
    ending.shell.remove();
    ending.ended();
  }

  function fly(moving: Run, body: GrowthBody | null, rest: GrowthRect | null): void {
    if (!body || !rest?.width) return;
    moving.flights = flightsOf(moving.face, body as unknown as HTMLElement, rest.width);
    moving.stays = stayingBehind(moving.face, moving.flights);
    moving.face.style.removeProperty("opacity");
    for (const { going, lands } of moving.flights) {
      if (getComputedStyle(going).display === "inline") going.classList.add("condensedFlies");
      going.style.transformOrigin = "0 0";
      lands.style.visibility = "hidden";
    }
  }

  const leaving = (elapsed: number): number => 1 - easeOut(share(elapsed, 0, oldLeavesMs));
  const coming = (elapsed: number): number => easeOut(share(elapsed, newComesAfterMs, newComesMs));

  function posed({ stage, at }: Run, elapsed: number): GrowthPose {
    return { left: at.x - at.width / 2, top: at.y - at.height / 2, width: at.width, height: at.height, radius: Math.min(at.radius, at.width / 2, at.height / 2), opacity: stage === "into" ? coming(elapsed) : stage === "back" ? leaving(elapsed) : behindShell };
  }

  function groundShown({ stage, bare, flights }: Run, elapsed: number): number {
    if (bare) return 0;
    if (stage === "held") return 1;
    if (stage === "back") return 1 - leaving(elapsed);
    return flights.length ? leaving(elapsed) : 1 - coming(elapsed);
  }

  function paint(moving: Run, elapsed: number): void {
    const { stage, shell, ground, clip, flights, stays, at } = moving;
    const pose = posed(moving, elapsed);
    shell.dataset.stage = stage;
    shell.style.transform = `translate(${pose.left}px, ${pose.top}px)`;
    shell.style.width = `${pose.width}px`;
    shell.style.height = `${pose.height}px`;
    ground.style.borderRadius = clip.style.borderRadius = `${pose.radius}px`;
    ground.style.opacity = String(groundShown(moving, elapsed));
    const kept = String(stage === "held" ? 1 : stage === "into" ? leaving(elapsed) : coming(elapsed));
    for (const one of stays) one.style.opacity = kept;
    const flown = at.flown / wholeFlight;
    for (const { going, byX, byY, grows } of flights) going.style.transform = `translate(${byX * flown}px, ${byY * flown}px) scale(${1 + (grows - 1) * flown})`;
  }

  function advance(): void {
    if (!run) return;
    const now = frameTime();
    const moving = run;
    const goal = moving.target();
    if (goal) moving.goal = sidesOf(goal, moving.stage === "into" ? wholeFlight : 0);
    let left = Math.min(longestFrameMs, now - moving.seen);
    moving.seen = now;
    moving.elapsed += left;
    while (left > 0) {
      const seconds = Math.min(stepMs, left) / 1000;
      for (const side of sides) {
        const { stiffness, damping } = pulls[side];
        moving.speed[side] += ((moving.goal[side] - moving.at[side]) * stiffness - moving.speed[side] * damping) * seconds;
        moving.at[side] += moving.speed[side] * seconds;
      }
      left -= stepMs;
    }
    const { elapsed } = moving;
    paint(moving, elapsed);
    if (moving.stage === "held") return;
    const still = sides.every((side) => Math.abs(moving.goal[side] - moving.at[side]) < settledWithin && Math.abs(moving.speed[side]) < settledSpeed);
    if (elapsed > longestMs || (still && elapsed > newComesAfterMs + newComesMs)) stop();
  }

  function tick(): void {
    advance();
    if (run) requestAnimationFrame(tick);
  }

  function ending(moving: Run): Promise<void> {
    window.setTimeout(() => {
      if (run === moving) stop();
    }, longestMs);
    return new Promise((resolve) => {
      moving.ended = resolve;
    });
  }

  return {
    lift: () => {
      const from = rectOf(card, radius);
      if (calm.matches || !from.width) return;
      last = from;
      start("held", from, from, () => from);
    },
    tell: (said) => {
      const line = run?.stage === "held" ? [...run.face.querySelectorAll(".condensedLine")].at(-1) : null;
      if (line) line.textContent = said;
      return run?.stage === "held";
    },
    waiting: () => run?.stage === "held",
    into: (target, body = null) => {
      if (run?.stage !== "held") return Promise.resolve();
      advance();
      Object.assign(run, { stage: "into", target, elapsed: 0 } satisfies Partial<Run>);
      fly(run, body, target());
      return ending(run);
    },
    hold: (from, face) => {
      if (!calm.matches && from.width) start("held", from, from, () => from, face);
    },
    back: (from, to, body = null) => {
      const size = to() ?? last;
      if (calm.matches || !size?.width || !from.width) return Promise.resolve();
      const moving = start("back", from, size, to);
      fly(moving, body, from);
      paint(moving, 0);
      return ending(moving);
    },
    pose: () => {
      advance();
      return run ? posed(run, run.elapsed) : null;
    },
    stop,
  };
}
