import type { LensCard, LensPointer, LensPose } from "./types.ts";

const boundsPower = 4.2;
const boundsFill = 0.92;
const edgeFrom = 0.04;
const edgeOver = 0.85;
const edgeShrink = 0.45;
const edgeDim = 0.55;
const edgePull = 0.03;
const cameraDistance = 1840;
const liftDepth = 170;
const sinkDepth = 190;
const sinkReach = 320;
const sinkDim = 0.42;
const sinkBlur = 2.4;
const edgeBlur = 7;
const edgeBlurFrom = 0.3;
const reach = 24;
const keepReach = 8;
const switchShare = 0.7;
const liftRate = 22;
const springStepsPerSecond = 240;
const inRate = 9;
const outRate = 7;
const pointerRate = 14;
const comeRate = 6;

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const cards = new Map<HTMLElement, LensCard>();
const pointer: LensPointer = { x: 0, y: 0, inside: false };
const eye = { x: 0, y: 0 };
let focus: HTMLElement | null = null;
let amount = 0;

const smooth = (value: number): number => {
  const at = Math.max(0, Math.min(1, value));
  return at * at * (3 - 2 * at);
};

const follow = (from: number, to: number, rate: number, seconds: number): number => {
  const next = calm.matches ? to : from + (to - from) * (1 - Math.exp(-rate * seconds));
  return Math.abs(to - next) < 0.001 ? to : next;
};

function gapTo(card: LensCard, x: number, y: number): number {
  return Math.hypot(Math.max(0, Math.abs(x - card.x) - card.width / 2), Math.max(0, Math.abs(y - card.y) - card.height / 2));
}

function edgeDepth(card: LensCard): number {
  const halfWidth = (window.innerWidth / 2) * boundsFill;
  const halfHeight = (window.innerHeight / 2) * boundsFill;
  const across = Math.abs(card.x - window.innerWidth / 2) / halfWidth;
  const down = Math.abs(card.y - window.innerHeight / 2) / halfHeight;
  return smooth((across ** boundsPower + down ** boundsPower - edgeFrom) / edgeOver);
}

function pickFocus(): void {
  if (document.body.dataset.dragging !== undefined && focus) return;
  if (!pointer.inside) {
    focus = null;
    return;
  }
  const held = focus ? cards.get(focus) : undefined;
  const heldGap = held && !held.flying ? gapTo(held, pointer.x, pointer.y) : Infinity;
  if (heldGap <= keepReach) return;
  let nearest: HTMLElement | null = null;
  let gap = Infinity;
  for (const [element, card] of cards) {
    if (card.flying || !card.width) continue;
    const away = gapTo(card, pointer.x, pointer.y);
    if (away < gap) {
      nearest = element;
      gap = away;
    }
  }
  if (gap > reach) focus = heldGap <= reach ? focus : null;
  else if (heldGap > reach || gap < heldGap * switchShare) focus = nearest;
}

export function joinLens(element: HTMLElement): void {
  cards.set(element, { x: 0, y: 0, width: 0, height: 0, lift: 0, liftSpeed: 0, come: 0, flying: true });
}

export function leaveLens(element: HTMLElement): void {
  cards.delete(element);
  if (focus === element) focus = null;
}

export function lensPose(element: HTMLElement, x: number, y: number, width: number, height: number, flying: boolean): LensPose | null {
  const card = cards.get(element);
  if (!card) return null;
  Object.assign(card, { x, y, width, height, flying });
  if (!width) return null;
  const lift = card.lift * card.come;
  const deep = edgeDepth(card) * (1 - Math.min(1, Math.max(0, card.lift))) * card.come;
  const sink = amount * card.come * (1 - Math.min(1, Math.max(0, card.lift))) * (1 - Math.exp(-((gapTo(card, eye.x, eye.y) / sinkReach) ** 2)));
  const behind = cameraDistance / (cameraDistance + sink * sinkDepth);
  const inward = behind * (1 - deep * edgePull) - 1;
  return {
    offsetX: (x - window.innerWidth / 2) * inward,
    offsetY: (y - window.innerHeight / 2) * inward,
    scale: (cameraDistance / (cameraDistance - lift * liftDepth)) * behind * (1 - deep * edgeShrink),
    opacity: (1 - deep * edgeDim) * (1 - sink * sinkDim),
    blur: sink * sinkBlur + Math.max(0, deep - edgeBlurFrom) * edgeBlur,
  };
}

export function tickLens(deltaMilliseconds: number): boolean {
  if (!cards.size) return false;
  const seconds = Math.min(0.05, deltaMilliseconds / 1000);
  pickFocus();
  let moving = false;
  const wanted = focus ? 1 : 0;
  if (amount === 0) Object.assign(eye, { x: pointer.x, y: pointer.y });
  if (amount !== wanted) {
    amount = follow(amount, wanted, wanted ? inRate : outRate, seconds);
    moving = true;
  }
  if (focus && (Math.abs(eye.x - pointer.x) > 0.5 || Math.abs(eye.y - pointer.y) > 0.5)) {
    eye.x = follow(eye.x, pointer.x, pointerRate, seconds);
    eye.y = follow(eye.y, pointer.y, pointerRate, seconds);
    moving = true;
  }
  for (const [element, card] of cards) {
    const come = card.flying ? 0 : 1;
    if (card.come !== come) {
      card.come = follow(card.come, come, comeRate, seconds);
      moving = true;
    }
    const target = element === focus ? 1 : 0;
    if (card.lift === target && card.liftSpeed === 0) continue;
    moving = true;
    if (calm.matches) {
      Object.assign(card, { lift: target, liftSpeed: 0 });
      continue;
    }
    const steps = Math.max(1, Math.ceil(seconds * springStepsPerSecond));
    const step = seconds / steps;
    for (let done = 0; done < steps; done += 1) {
      card.liftSpeed += ((target - card.lift) * liftRate * liftRate - card.liftSpeed * liftRate * 1.7) * step;
      card.lift += card.liftSpeed * step;
    }
    if (Math.abs(target - card.lift) < 0.001 && Math.abs(card.liftSpeed) < 0.01) Object.assign(card, { lift: target, liftSpeed: 0 });
  }
  return moving;
}

export function watchPointer(): () => void {
  const move = (event: PointerEvent): void => {
    Object.assign(pointer, { x: event.clientX, y: event.clientY, inside: event.pointerType !== "touch" || event.buttons > 0 });
  };
  const away = (event: PointerEvent): void => {
    if (event.relatedTarget === null) pointer.inside = false;
  };
  const lost = (): void => {
    pointer.inside = false;
  };
  window.addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerout", away);
  window.addEventListener("blur", lost);
  return () => {
    window.removeEventListener("pointermove", move);
    document.removeEventListener("pointerout", away);
    window.removeEventListener("blur", lost);
  };
}
