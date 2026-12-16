import { Container, Glass, Group, Html, Scene as GlassScene } from "@liquid-dom/core";
import { glassCss } from "../../../mcp/apps/widgetKit/glass.ts";
import { appCardStyle, cardRadius, mountAppCard } from "./appCard.ts";
import { PLATFORM_BRANDS } from "./platformBrands.ts";
import { dragCss, dragShear, dragTilt, makeDraggable } from "./drag.ts";
import { makeHoverable, tickHover } from "./hover.ts";
import { ripple, tickRipple } from "./ripple.ts";
import { hoverLight, lightRing, lightRingCss, mountLightRing, pressLight, tickLightRing, type RingShape } from "./lightRing.ts";
import { forgetReveal, revealGlass, revealIn, revealLook, tickReveal } from "./reveal.ts";
import { glassContentCss, swapPictures } from "./glassContent.ts";
import { insideCss } from "./revealInside.ts";
import { snapshotReady, startGlassStage } from "./glassStage.ts";
import { cardsCss, loadCards, renderCard } from "./cards/index.ts";
import { forgetInside, setLazyLoading, wantInside } from "./cards/lazy.ts";
import { registerCardHtml } from "./cards/cardHtml.ts";
import { initFloatPanel, tickFloatPanel } from "./cards/floatPanel.ts";
import type { Platform } from "../../../cli/runner/helpers/platforms.ts";

const overhangPad = 14;

const style = document.createElement("style");
style.textContent = `${glassCss({ surface: ".glass", dark: [`html[data-kit-theme="dark"] body`] })}
.appGrid{position:fixed;inset:0;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:40px;padding:48px;box-sizing:border-box;pointer-events:none}
.appGrid[hidden]{display:none}
.appCard{pointer-events:auto;cursor:pointer}
${cardsCss}
.cardGrid{overflow-x:hidden}
.cardSlot{position:relative;flex:none;pointer-events:none}
${lightRingCss}
.cardOverhang{box-sizing:border-box;padding:${overhangPad}px;pointer-events:none;font-family:"Satoshi",sans-serif}
.cardOverhangBox{position:relative;width:100%;height:100%}
[data-pass-through],[data-pass-through] *{pointer-events:none!important}
[data-html-in-canvas-host] *{user-select:none;-webkit-user-select:none}
${glassContentCss}
${insideCss}
${dragCss}`;
document.head.append(style);
const cardStyle = appCardStyle();
const unmountLightRing = mountLightRing();

const canvas = document.querySelector<HTMLCanvasElement>("#mapCanvas")!;

const glassScene = new GlassScene();
const glassOptions = { blur: 12, spacing: 28, tint: { r: 1, g: 1, b: 1, a: 0.06 } };
const container = glassScene.add(new Container(glassOptions));
const waitingRoom = glassScene.add(new Container({ ...glassOptions, opacity: 0 }));
initFloatPanel(glassScene);
const glassOf = new Map<HTMLElement, { group: Group; glass: Glass }>();
const glassObserver = new ResizeObserver(() => placeGlass());

const undrag = new Map<HTMLElement, () => void>();
const unhover = new Map<HTMLElement, () => void>();
setLazyLoading(true);
const snapshotWaitMs = 400;
const paintWaiters = new Set<(changed: readonly Element[]) => void>();
canvas.addEventListener("paint", (event) => {
  const changed = (event as Event & { changedElements?: readonly Element[] }).changedElements ?? [];
  if (!changed.length) return;
  for (const waiter of [...paintWaiters]) waiter(changed);
});
const waiting = new Set<HTMLElement>();
const pressOf = new Map<HTMLElement, { value: number; target: number }>();
const pressedScale = 0.965;
const pressRate = 23;
const contentOf = new Map<HTMLElement, { card: HTMLElement; html: Html; overhang: Html | null; release: () => void }>();

function addGlass(element: HTMLElement, live: HTMLElement = element): { group: Group; glass: Glass } {
  const group = container.add(new Group());
  const glass = group.add(new Glass({ cornerRadius: cardRadius }));
  glassOf.set(element, { group, glass });
  glassObserver.observe(element);
  undrag.set(element, makeDraggable(element, placeGlass, live));
  let pressedAt = { x: 0.5, y: 0.5 };
  live.addEventListener("pointerdown", (event) => {
    const rect = element.getBoundingClientRect();
    pressedAt = { x: (event.clientX - rect.left) / Math.max(1, rect.width), y: (event.clientY - rect.top) / Math.max(1, rect.height) };
  });
  live.addEventListener("click", () => {
    lightRing(() => glassShapeOf(element), () => pointIn(element, pressedAt));
  });
  const shape = () => glassShapeOf(element);
  const press = { value: 1, target: 1 };
  pressOf.set(element, press);
  live.addEventListener("pointermove", (event) => {
    hoverLight(element, shape, { x: event.clientX, y: event.clientY });
    if (press.target < 1) pressLight(element, shape, { x: event.clientX, y: event.clientY });
  });
  live.addEventListener("pointerleave", () => hoverLight(element, shape, null));
  live.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    press.target = pressedScale;
    pressLight(element, shape, { x: event.clientX, y: event.clientY });
  });
  const release = () => {
    press.target = 1;
    pressLight(element, shape, null);
  };
  live.addEventListener("pointerup", release);
  live.addEventListener("pointercancel", release);
  live.addEventListener("lostpointercapture", release);
  unhover.set(element, makeHoverable(element, group, glassScene, container, glassOptions, live, () => liftOverhang(element)));
  return { group, glass };
}

function glassShapeOf(element: HTMLElement): RingShape | null {
  const entry = glassOf.get(element);
  if (!entry || entry.glass.width <= 0) return null;
  const { group, glass } = entry;
  const scaleX = group.scaleX ?? 1;
  const scaleY = group.scaleY ?? 1;
  const width = glass.width * scaleX;
  const height = glass.height * scaleY;
  const centerX = group.x + glass.width / 2;
  const centerY = group.y + glass.height / 2;
  return { left: centerX - width / 2, top: centerY - height / 2, width, height, radius: glass.cornerRadius * Math.min(scaleX, scaleY) };
}

function pointIn(element: HTMLElement, at: { x: number; y: number }): { x: number; y: number } {
  const shape = glassShapeOf(element);
  return shape ? { x: shape.left + shape.width * at.x, y: shape.top + shape.height * at.y } : { x: 0, y: 0 };
}

function easePresses(deltaMilliseconds: number): boolean {
  let moving = false;
  for (const press of pressOf.values()) {
    if (Math.abs(press.target - press.value) < 0.0005) {
      press.value = press.target;
      continue;
    }
    press.value += (press.target - press.value) * (1 - Math.exp(-(deltaMilliseconds / 1000) * pressRate));
    moving = true;
  }
  return moving;
}

function liftOverhang(element: HTMLElement): void {
  const overhang = contentOf.get(element)?.overhang;
  if (overhang) glassScene.add(overhang);
}

function rippleCard(element: HTMLElement): void {
  const glass = glassOf.get(element);
  if (glass) ripple(glass.group, glassScene, container, glassOptions, () => liftOverhang(element));
  lightRing(() => glassShapeOf(element), () => pointIn(element, { x: 0.5, y: 0.5 }));
}

function addGlassCard(card: HTMLElement, parent: HTMLElement, overhangSelector?: string): HTMLElement {
  const slot = document.createElement("div");
  slot.className = "cardSlot";
  parent.append(slot);
  slot.append(card);
  let overhangHolder: HTMLElement | null = null;
  if (overhangSelector) {
    overhangHolder = document.createElement("div");
    overhangHolder.className = "cardOverhang";
    const box = document.createElement("div");
    box.className = "cardOverhangBox";
    box.append(...card.querySelectorAll(overhangSelector));
    overhangHolder.append(box);
  }
  const size = () => ({ width: card.offsetWidth, height: card.offsetHeight });
  const first = size();
  slot.style.width = `${first.width}px`;
  slot.style.height = `${first.height}px`;
  const { glass } = addGlass(slot, card);
  const html = glass.add(new Html({ width: first.width, height: first.height, element: card }));
  registerCardHtml(card, html);
  const overhang = overhangHolder ? glassScene.add(new Html({ width: first.width + overhangPad * 2, height: first.height + overhangPad * 2, element: overhangHolder })) : null;
  if (overhang) overhang.host.dataset.passThrough = "";
  const unswap = swapPictures(card);
  let resized = 0;
  const applySize = (next: { width: number; height: number }) => {
    paintWaiters.delete(waitForSnapshot);
    window.clearTimeout(resized);
    html.width = next.width;
    html.height = next.height;
    if (overhang) {
      overhang.width = next.width + overhangPad * 2;
      overhang.height = next.height + overhangPad * 2;
    }
    placeGlass();
  };
  const waitForSnapshot = (changed: readonly Element[]) => {
    if (changed.some((one) => one === card || card.contains(one) || one.contains(card))) applySize(size());
  };
  const sizer = new ResizeObserver(() => {
    const next = size();
    if (!next.width || !next.height) return;
    slot.style.width = `${next.width}px`;
    slot.style.height = `${next.height}px`;
    placeGlass();
    if (next.width === html.width && next.height === html.height) return;
    paintWaiters.add(waitForSnapshot);
    window.clearTimeout(resized);
    resized = window.setTimeout(() => applySize(size()), snapshotWaitMs);
  });
  sizer.observe(card);
  contentOf.set(slot, {
    card,
    html,
    overhang,
    release: () => {
      sizer.disconnect();
      paintWaiters.delete(waitForSnapshot);
      window.clearTimeout(resized);
      unswap();
      html.remove();
      card.remove();
      overhang?.remove();
      overhangHolder?.remove();
    },
  });
  return slot;
}

function dropGlass(element: HTMLElement): void {
  waiting.delete(element);
  inView.delete(element);
  readySlots.delete(element);
  loadObserver.unobserve(element);
  revealObserver.unobserve(element);
  const card = contentOf.get(element)?.card;
  if (card) forgetInside(card);
  pressOf.delete(element);
  hoverLight(element, () => null, null);
  pressLight(element, () => null, null);
  contentOf.get(element)?.release();
  contentOf.delete(element);
  unhover.get(element)?.();
  unhover.delete(element);
  glassOf.get(element)?.group.remove();
  glassOf.delete(element);
  glassObserver.unobserve(element);
  undrag.get(element)?.();
  undrag.delete(element);
  forgetReveal(element);
}

function tiltAndShear(tilt: number, shear: number): { outer: number; scaleX: number; scaleY: number; inner: number } {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const m00 = cos;
  const m01 = cos * shear - sin;
  const m10 = sin;
  const m11 = sin * shear + cos;
  const e = (m00 + m11) / 2;
  const f = (m00 - m11) / 2;
  const g = (m10 + m01) / 2;
  const h = (m10 - m01) / 2;
  const q = Math.hypot(e, h);
  const r = Math.hypot(f, g);
  const a1 = Math.atan2(g, f);
  const a2 = Math.atan2(h, e);
  return { outer: (a2 + a1) / 2, scaleX: q + r, scaleY: q - r, inner: (a2 - a1) / 2 };
}

function placeGlass(): void {
  for (const [element, { group, glass }] of glassOf) {
    const rect = element.getBoundingClientRect();
    const shown = rect.width && element.offsetWidth ? revealGlass(element, element.offsetWidth, element.offsetHeight, cardRadius) : { width: 0, height: 0, radius: cardRadius };
    const width = shown.width;
    const height = shown.height;
    glass.width = width;
    glass.height = height;
    glass.cornerRadius = shown.radius;
    const pose = tiltAndShear((dragTilt(element) * Math.PI) / 180, dragShear(element));
    group.x = rect.left + rect.width / 2 - width / 2;
    group.y = rect.top + rect.height / 2 - height / 2;
    group.origin = { x: width / 2, y: height / 2 };
    const squeeze = pressOf.get(element)?.value ?? 1;
    group.rotation = pose.outer;
    group.scaleX = pose.scaleX * squeeze;
    group.scaleY = pose.scaleY * squeeze;
    glass.x = 0;
    glass.y = 0;
    glass.origin = { x: width / 2, y: height / 2 };
    glass.rotation = pose.inner;
    const content = contentOf.get(element);
    if (content) {
      const look = revealLook(element);
      const { html, overhang } = content;
      const showing = rect.width > 0;
      const visibility = showing ? "" : "hidden";
      if (content.card.style.visibility !== visibility) content.card.style.visibility = visibility;
      const pointer = waiting.has(element) ? "none" : "";
      if (content.card.style.pointerEvents !== pointer) content.card.style.pointerEvents = pointer;
      if (overhang) {
        overhang.x = rect.left + rect.width / 2 - overhang.width / 2;
        overhang.y = rect.top + rect.height / 2 - overhang.height / 2;
        overhang.origin = { x: overhang.width / 2, y: overhang.height / 2 };
        overhang.rotation = (dragTilt(element) * Math.PI) / 180;
        overhang.scaleX = look.scale * squeeze;
        overhang.scaleY = look.scale * squeeze;
        overhang.blur = look.blur;
        overhang.opacity = showing ? look.opacity : 0;
      }
      html.x = (width - html.width) / 2;
      html.y = (height - html.height) / 2;
      html.origin = { x: html.width / 2, y: html.height / 2 };
      html.scaleX = look.scale;
      html.scaleY = look.scale;
      html.blur = look.blur;
      html.opacity = waiting.has(element) ? 0 : look.opacity;
    }
  }
}

const inView = new Set<HTMLElement>();
const readySlots = new Set<HTMLElement>();
const decodeLimitMs = 1500;
const snapshotLimitMs = 2500;
const snapshotPollMs = 50;

async function snapshotLanded(host: HTMLElement): Promise<void> {
  const began = performance.now();
  while (!snapshotReady(host) && host.isConnected && performance.now() - began < snapshotLimitMs) {
    await new Promise((resolve) => setTimeout(resolve, snapshotPollMs));
  }
}

function picturesDecoded(card: HTMLElement): Promise<void> {
  const decoding = Promise.all([...card.querySelectorAll("img")].map((img) => img.decode().catch(() => undefined)));
  return Promise.race([decoding.then(() => undefined), new Promise<void>((resolve) => setTimeout(resolve, decodeLimitMs))]);
}

function revealSlots(slots: HTMLElement[]): void {
  const due = slots.filter((slot) => waiting.has(slot) && inView.has(slot) && readySlots.has(slot));
  if (!due.length) return;
  due.sort((left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top);
  for (const slot of due) {
    revealObserver.unobserve(slot);
    waiting.delete(slot);
    const glass = glassOf.get(slot);
    if (glass) container.add(glass.group);
    inView.delete(slot);
  }
  revealIn(due, cardRadius, () => null, rippleCard);
  placeGlass();
}

const loadObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const slot = entry.target as HTMLElement;
    loadObserver.unobserve(slot);
    const card = contentOf.get(slot)?.card;
    if (!card) continue;
    wantInside(card);
    const host = contentOf.get(slot)?.html.host;
    void picturesDecoded(card)
      .then(() => (host ? snapshotLanded(host) : undefined))
      .then(() => {
        readySlots.add(slot);
        revealSlots([slot]);
      });
  }
}, { rootMargin: "600px 0px" });

const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const slot = entry.target as HTMLElement;
    if (entry.isIntersecting) inView.add(slot);
    else inView.delete(slot);
  }
  revealSlots(entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement));
}, { threshold: 0.15 });

const grid = document.createElement("div");
grid.className = "appGrid";
const cardGrid = document.createElement("div");
cardGrid.className = "cardGrid";
cardGrid.hidden = true;
document.body.append(grid, cardGrid);

const cards = PLATFORM_BRANDS.map((brand) => {
  const card = mountAppCard(grid, brand, 1);
  const slot = addGlassCard(card.element, grid, ".appBadge");
  card.element.addEventListener("click", () => void openPlatform(brand.platform));
  return { card, slot };
});
const platformSlots = () => cards.map(({ slot }) => slot);
const overhangOf = (slot: HTMLElement) => (contentOf.get(slot)?.overhang?.element as HTMLElement | null) ?? null;
revealIn(platformSlots(), cardRadius, overhangOf, rippleCard);

let openSeq = 0;

function showPlatforms(): void {
  openSeq += 1;
  for (const element of [...cardGrid.children] as HTMLElement[]) dropGlass(element);
  cardGrid.replaceChildren();
  cardGrid.hidden = true;
  grid.hidden = false;
  revealIn(platformSlots(), cardRadius, overhangOf, rippleCard);
  placeGlass();
}

async function openPlatform(platform: Platform): Promise<void> {
  const seq = ++openSeq;
  for (const element of [...cardGrid.children] as HTMLElement[]) dropGlass(element);
  cardGrid.replaceChildren();
  grid.hidden = true;
  cardGrid.hidden = false;
  placeGlass();
  try {
    const found = await loadCards(platform);
    if (seq !== openSeq) return;
    if (!found.length) {
      cardGrid.append(Object.assign(document.createElement("div"), { className: "cardEmpty", textContent: "Nothing stored yet" }));
      return;
    }
    const shown = found.map((card) => addGlassCard(renderCard(card), cardGrid));
    for (const slot of shown) {
      waiting.add(slot);
      const glass = glassOf.get(slot);
      if (glass) waitingRoom.add(glass.group);
      loadObserver.observe(slot);
      revealObserver.observe(slot);
    }
  } catch (error) {
    if (seq !== openSeq) return;
    cardGrid.append(Object.assign(document.createElement("div"), { className: "cardEmpty", textContent: error instanceof Error ? error.message : String(error) }));
  }
  placeGlass();
}

function leaveCards(event: MouseEvent | KeyboardEvent): void {
  if (cardGrid.hidden) return;
  if (event instanceof KeyboardEvent ? event.key === "Escape" : event.target === cardGrid) showPlatforms();
}
cardGrid.addEventListener("click", leaveCards);
cardGrid.addEventListener("scroll", () => placeGlass(), { passive: true });

function scrollCards(event: WheelEvent): void {
  if (cardGrid.hidden || !(event.target instanceof Element) || !event.target.closest("[data-html-in-canvas-host]")) return;
  cardGrid.scrollBy({ top: event.deltaY, left: 0 });
}
window.addEventListener("wheel", scrollCards, { passive: true });
window.addEventListener("keydown", leaveCards);
cardGrid.style.pointerEvents = "auto";

function lightCenter(): { x: number; y: number } {
  const rect = (cardGrid.hidden ? grid : cardGrid).getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

const restingLight = container.lightDirection;
const lightSwing = 0.5;
let lightTarget = restingLight;

function aimLight(event: PointerEvent): void {
  const center = lightCenter();
  const towardX = event.clientX - center.x;
  const towardY = event.clientY - center.y;
  if (towardX === 0 && towardY === 0) return;
  const turn = Math.atan2(Math.sin(Math.atan2(towardX, -towardY) - restingLight), Math.cos(Math.atan2(towardX, -towardY) - restingLight));
  lightTarget = restingLight + Math.max(-lightSwing, Math.min(lightSwing, turn));
}

let lastFrame = performance.now();

function easeLight(): void {
  container.lightDirection += (lightTarget - container.lightDirection) * 0.08;
  const now = performance.now();
  tickHover(Math.min(64, now - lastFrame));
  tickRipple(Math.min(64, now - lastFrame));
  tickLightRing(Math.min(64, now - lastFrame));
  tickFloatPanel(Math.min(64, now - lastFrame));
  if (easePresses(Math.min(64, now - lastFrame))) placeGlass();
  if (tickReveal(Math.min(64, now - lastFrame))) placeGlass();
  lastFrame = now;
}
window.addEventListener("pointermove", aimLight);

const stop = await startGlassStage(canvas, glassScene, easeLight, placeGlass);
Object.assign(globalThis, { setPlatformCount: (platform: string, count: number) => cards.find(({ card }) => card.brand.platform === platform)?.card.setCount(count) });

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.dispose(() => {
    stop();
    style.remove();
    glassObserver.disconnect();
    window.removeEventListener("keydown", leaveCards);
    grid.remove();
    cardGrid.remove();
    cardStyle.remove();
    unmountLightRing();
    window.removeEventListener("pointermove", aimLight);
  });
}
