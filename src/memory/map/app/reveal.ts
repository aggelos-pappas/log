import { AnimationManager, Easing, easing, spring, type SpringTransition } from "@liquid-dom/layout/animation";
import { holdInside, type InsideReveal } from "./revealInside.ts";

export interface RevealState {
  offsetX: number;
  offsetY: number;
  grow: number;
  rounding: number;
  contentScale: number;
  contentBlur: number;
  contentOpacity: number;
}

export interface RevealOrigin {
  x: number;
  y: number;
}

export interface RevealShape {
  cornerRadius: number;
  closedSize: number;
  masked: boolean;
}

export interface HeldPart {
  element: HTMLElement;
  play: (position?: SpringTransition) => { grown: Promise<void>; done: Promise<void> };
}

const cardClosedSize = 40;
const closedRadius = 130;
const closedContentScale = 0.9;
const closedContentBlur = 10;
const staggerMs = 140;

export const positionTransition = spring({ stiffness: 144, damping: 14, velocity: 2400 });
export const partPositionTransition = spring({ stiffness: 144, damping: 14, velocity: 600 });
const sizeTransition = spring({ stiffness: 520, damping: 26 });
const contentScaleTransition = spring({ stiffness: 480, damping: 22 });
const radiusTransition = spring({ stiffness: 300, damping: 26 });
const contentTransition = spring({ stiffness: 420, damping: 34 });
const contentBlurTransition = easing({ duration: 0.22, ease: Easing.easeOut });

const manager = new AnimationManager();
const states = new WeakMap<HTMLElement, RevealState>();
const shapes = new WeakMap<HTMLElement, RevealShape>();
const timers = new WeakMap<HTMLElement, number>();
const insides = new WeakMap<HTMLElement, InsideReveal>();
const painting = new Set<HTMLElement>();
const opened = new WeakMap<RevealState, () => void>();
const unmasked = new WeakSet<RevealState>();

const uniformStart = 0.25;

function uniformScale(state: RevealState): number {
  return uniformStart + (1 - uniformStart) * state.grow;
}

export function revealLook(element: HTMLElement): { scale: number; blur: number; opacity: number } {
  const state = states.get(element);
  if (!state) return { scale: 1, blur: 0, opacity: 1 };
  const scale = shapes.get(element)?.masked === false ? uniformScale(state) : state.contentScale;
  return { scale, blur: state.contentBlur, opacity: Math.max(0, Math.min(1, state.contentOpacity)) };
}

export function revealGlass(element: HTMLElement, width: number, height: number, cornerRadius: number): { width: number; height: number; radius: number } {
  const state = states.get(element);
  if (!state) return { width, height, radius: cornerRadius };
  if (shapes.get(element)?.masked === false) {
    const scale = uniformScale(state);
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    const pill = Math.min(scaledWidth, scaledHeight) / 2;
    const settled = cornerRadius * scale;
    return { width: scaledWidth, height: scaledHeight, radius: Math.min(pill, settled + (pill - settled) * (1 - Math.min(1, state.rounding))) };
  }
  const closedSize = shapes.get(element)?.closedSize ?? cardClosedSize;
  const closedWidth = Math.min(closedSize, width);
  const closedHeight = Math.min(closedSize, height);
  const grownWidth = closedWidth + (width - closedWidth) * state.grow;
  const grownHeight = closedHeight + (height - closedHeight) * state.grow;
  const radius = closedRadius + (cornerRadius - closedRadius) * state.rounding;
  return { width: grownWidth, height: grownHeight, radius: Math.min(radius, grownWidth / 2, grownHeight / 2) };
}

function clearPaint(element: HTMLElement): void {
  for (const property of ["translate", "scale", "filter", "opacity", "clipPath"] as const) element.style[property] = "";
}

function paint(element: HTMLElement, state: RevealState): void {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const glass = revealGlass(element, width, height, shapes.get(element)?.cornerRadius ?? 0);
  const scale = state.contentScale;
  element.style.translate = `${state.offsetX}px ${state.offsetY}px`;
  element.style.scale = String(scale);
  element.style.filter = state.contentBlur < 0.05 ? "" : `blur(${state.contentBlur}px)`;
  element.style.opacity = String(Math.max(0, Math.min(1, state.contentOpacity)));
  if (state.grow >= 1) {
    unmasked.add(state);
    opened.get(state)?.();
    opened.delete(state);
  }
  const masked = shapes.get(element)?.masked && !unmasked.has(state);
  const insetX = Math.max(0, (width - glass.width / scale) / 2);
  const insetY = Math.max(0, (height - glass.height / scale) / 2);
  element.style.clipPath = masked ? `inset(${insetY}px ${insetX}px round ${glass.radius / scale}px)` : "";
}

function stop(element: HTMLElement): void {
  const state = states.get(element);
  if (state) manager.stop(state);
  window.clearTimeout(timers.get(element));
}

export function centerOf(element: HTMLElement): RevealOrigin {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function shapeOf(element: HTMLElement): RevealShape {
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const corner = getComputedStyle(element).borderTopLeftRadius;
  const cornerRadius = corner.endsWith("%") ? (Math.min(width, height) * parseFloat(corner)) / 100 : parseFloat(corner) || 0;
  return { cornerRadius, closedSize: Math.min(cardClosedSize, Math.max(8, Math.min(width, height) * 0.3)), masked: true };
}

export function holdPart(element: HTMLElement, origin: RevealOrigin, shape: RevealShape): HeldPart {
  stop(element);
  clearPaint(element);
  const resting = centerOf(element);
  const state: RevealState = {
    offsetX: origin.x - resting.x,
    offsetY: origin.y - resting.y,
    grow: 0,
    rounding: 0,
    contentScale: closedContentScale,
    contentBlur: closedContentBlur,
    contentOpacity: shape.masked ? 0 : 1,
  };
  shapes.set(element, shape);
  states.set(element, state);
  painting.add(element);
  paint(element, state);
  const play = (position: SpringTransition = partPositionTransition) => {
    const grown = new Promise<void>((resolve) => opened.set(state, resolve));
    const content = Promise.all([
      manager.animate(state, { contentScale: 1 }, contentScaleTransition).finished,
      manager.animate(state, { contentBlur: 0 }, contentBlurTransition).finished,
      manager.animate(state, { contentOpacity: 1 }, contentTransition).finished,
    ]);
    const done = Promise.all([
      manager.animate(state, { offsetX: 0, offsetY: 0 }, position).finished,
      manager.animate(state, { grow: 1 }, sizeTransition).finished,
      manager.animate(state, { rounding: 1 }, radiusTransition).finished,
      content,
    ]).then(() => {
      if (states.get(element) !== state) return;
      states.delete(element);
      painting.delete(element);
      clearPaint(element);
    });
    return { grown, done };
  };
  return { element, play };
}

export function releasePart(element: HTMLElement): void {
  stop(element);
  states.delete(element);
  painting.delete(element);
  clearPaint(element);
}

export function revealIn(elements: readonly HTMLElement[], cornerRadius: number, inside: (element: HTMLElement) => HTMLElement | null = (element) => element, played: (element: HTMLElement) => void = () => undefined): void {
  for (const element of elements) forgetReveal(element);
  elements.forEach((element, index) => {
    const card = holdPart(element, centerOf(element), { cornerRadius, closedSize: cardClosedSize, masked: false });
    const holder = inside(element);
    const insideReveal = holder ? holdInside(holder) : null;
    if (insideReveal) insides.set(element, insideReveal);
    timers.set(element, window.setTimeout(() => {
      const { grown } = card.play(positionTransition);
      played(element);
      void grown.then(() => {
        if (insideReveal && insides.get(element) !== insideReveal) return;
        insideReveal?.start();
      });
    }, index * staggerMs));
  });
}

export function forgetReveal(element: HTMLElement): void {
  insides.get(element)?.stop();
  insides.delete(element);
  releasePart(element);
  const badge = element.querySelector<HTMLElement>(".appBadge");
  if (badge) releasePart(badge);
}

export function tickReveal(deltaMilliseconds: number): boolean {
  if (!painting.size) return false;
  manager.tick(deltaMilliseconds);
  for (const element of painting) {
    const state = states.get(element);
    if (state) paint(element, state);
  }
  return true;
}
