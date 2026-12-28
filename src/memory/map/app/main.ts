import { Container, Glass, Group, Html, Scene as GlassScene } from "@liquid-dom/core";
import { glassCss } from "../../../mcp/apps/widgetKit/glass.ts";
import { appCardStyle, cardRadius, mountAppCard } from "./appCard.ts";
import { PLATFORM_BRANDS } from "./platformBrands.ts";
import { dragCss, dragShear, dragTilt, makeDraggable } from "./drag.ts";
import { makeHoverable, tickHover } from "./hover.ts";
import { cardLight, lightRing, tickLightRing, type RingShape } from "./lightRing.ts";
import { arrive, forgetRing, inRing, leave, letGo, ringPose, tickRing, type RingTurn } from "./ring/index.ts";
import { glassContentCss, swapPictures } from "./glassContent.ts";
import { markHost, snapshotReady, startGlassStage } from "./glassStage.ts";
import { cardsCss, gatherShown, loadAround, loadCards, renderCard, warmAround, type AroundCards } from "./cards/index.ts";
import { openingOf, opensOnClick, type Opening } from "./cards/opens.ts";
import { kitOffer, offerOf, renderKit, seenLine, showing, type AskOffer } from "./asks/index.ts";
import type { MapStart, OpenedCard, Shown } from "./apiTypes.ts";
import { liveCss, mountLive } from "./live/index.ts";
import type { MapCard } from "./cards/types.ts";
import { forgetInside, setLazyLoading, wantInside } from "./cards/lazy.ts";
import { registerCardHtml } from "./cards/cardHtml.ts";
import { initFloatPanel, tickFloatPanel } from "./cards/floatPanel.ts";
import type { Platform } from "../../../cli/runner/helpers/platforms.ts";
import { gatherNotice, mountScreenPlayer, noticeCard, screenPlayerCss, type ShownCard } from "./screens/screenPlayer.ts";
import { mountMapView } from "./mapView/index.ts";
import { mapViewCss } from "./mapView/style.ts";
import { arrangeCards, floatCard, floatOf, floating, mountPageDots, mountPush, pageDotsCss, planPages, settleCard, type CardSize, type PageAlign, type PageArea } from "./pages/index.ts";
import { joinLens, leaveLens, lensPose, tickLens, watchPointer } from "./lens/index.ts";
import { cornerShapeOf } from "./cornerShape.ts";
import { applyTheme, lookCss } from "./look/index.ts";
import { fadeRoom } from "./look/edgeFade.ts";
import { api, hosted } from "./api.ts";
import { arcInsideSquircle, clipTo, lookInside } from "./placedCards.ts";
import { roomGrowsInto, roomHolds, roomHosted, roomOpens, roomPose, showsIn, wholeRoom, foldRoom, growRoom, roomCanGrow, roomFolded, roomGrown, roomSize, type RoomSize } from "./hostRoom.ts";
import type { GrowthRect } from "../../../mcp/apps/widgetKit/condensed/types.ts";
import { connectCss, connectOffer, liveTitle, needsSignIn, readConnect, renderConnectAsk, renderConnectLive, tickOver, viewOfNeed, watchNeeds, type ConnectStart, type ConnectView } from "./connect/index.ts";
import { askedStart, openingFailed, openingLanded, showAddress } from "./start.ts";
import { notificationCardCss } from "./screens/notificationCard.ts";
import { noticeLookCss } from "./screens/noticeLook.ts";

const overhangPad = 14;
applyTheme();

const style = document.createElement("style");
style.textContent = `${glassCss({ surface: ".glass", dark: [`html[data-kit-theme="dark"] body`] })}
.appGrid{position:fixed;inset:0;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:40px;padding:48px;box-sizing:border-box;pointer-events:none}
.appGrid[hidden]{display:none}
.appCard{pointer-events:auto;cursor:pointer}
${cardsCss}
${notificationCardCss}
${noticeLookCss}
${screenPlayerCss}
${liveCss}
${mapViewCss}
${connectCss}
${lookCss}
.cardGrid{overflow:hidden}
.cardGrid>.cardSlot{position:absolute}
.measureRoom{position:fixed;inset:0;visibility:hidden;pointer-events:none;overflow:hidden}
.measureRoom>.cardSlot{position:absolute;left:0;top:0}
${pageDotsCss}
.leavingCards{position:fixed;inset:0;pointer-events:none}
.leavingCards>.cardSlot{position:fixed}
.cardSlot{position:relative;flex:none;pointer-events:none}
.cardOverhang{box-sizing:border-box;padding:${overhangPad}px;pointer-events:none;font-family:"Satoshi",sans-serif}
.cardOverhangBox{position:relative;width:100%;height:100%}
[data-pass-through],[data-pass-through] *,[data-still],[data-still] *{pointer-events:none!important}
[data-away]{visibility:hidden}
[data-html-in-canvas-host] *{user-select:none;-webkit-user-select:none}
${glassContentCss}
${dragCss}`;
document.head.append(style);
if (roomHosted()) document.documentElement.dataset.onePiece = "";
const cardStyle = appCardStyle();

const canvas = document.querySelector<HTMLCanvasElement>("#mapCanvas")!;

const glassScene = new GlassScene();
const glassOptions = { specularOpacity: 0, blur: 22, spacing: 28, tint: { r: 1, g: 1, b: 1, a: 0.06 }, shadowColor: { r: 0.05, g: 0.17, b: 0.34, a: 0.07 }, shadowOffsetX: 0, shadowOffsetY: 6, shadowBlur: 26, shadowSpread: 0 };
const container = glassScene.add(new Container(glassOptions));
const waitingRoom = glassScene.add(new Container({ ...glassOptions, opacity: 0 }));
initFloatPanel(glassScene);
const liveOver = 20;
const liveHomes = new Map<HTMLElement, Container>();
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
const resettle = new Map<HTMLElement, (size: CardSize) => void>();
const contentOf = new Map<HTMLElement, { card: HTMLElement; html: Html; overhang: Html | null; release: () => void }>();

function addGlass(element: HTMLElement, live: HTMLElement = element, home: Container = container): { group: Group; glass: Glass } {
  const group = home.add(new Group());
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
    if (roomHosted()) cardLight(() => pieceOf(standing(element)), pressedAt, cardRadius);
    else lightRing(() => glassShapeOf(standing(element)), () => pointIn(standing(element), pressedAt));
  });
  const press = { value: 1, target: 1 };
  pressOf.set(element, press);
  live.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    press.target = pressedScale;
  });
  const release = () => {
    press.target = 1;
  };
  live.addEventListener("pointerup", release);
  live.addEventListener("pointercancel", release);
  live.addEventListener("lostpointercapture", release);
  unhover.set(element, makeHoverable(element, group, glassScene, home, glassOptions, live, () => liftOverhang(element)));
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
  return { left: centerX - width / 2, top: centerY - height / 2, width, height, radius: glass.cornerRadius * Math.min(scaleX, scaleY), turn: (dragTilt(element) * Math.PI) / 180, lean: dragShear(element) };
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

function addGlassCard(card: HTMLElement, parent: HTMLElement, overhangSelector?: string, home: Container = container): HTMLElement {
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
  const shapeCorners = ({ width, height }: { width: number; height: number }) => card.style.setProperty("--corners", cornerShapeOf(width, height, cardRadius));
  shapeCorners(first);
  const unswap = swapPictures(card);
  const { glass } = addGlass(slot, card, home);
  const html = glass.add(new Html({ width: first.width, height: first.height, element: card }));
  registerCardHtml(card, html);
  const overhang = overhangHolder ? glassScene.add(new Html({ width: first.width + overhangPad * 2, height: first.height + overhangPad * 2, element: overhangHolder })) : null;
  if (overhang) overhang.host.dataset.passThrough = "";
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
    if (!liveHomes.has(slot)) slot.style.height = `${next.height}px`;
    shapeCorners(next);
    resettle.get(slot)?.(next);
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
  resettle.delete(element);
  settleCard(element);
  leaveLens(element);
  const card = contentOf.get(element)?.card;
  if (card) forgetInside(card);
  pressOf.delete(element);
  contentOf.get(element)?.release();
  contentOf.delete(element);
  unhover.get(element)?.();
  unhover.delete(element);
  glassOf.get(element)?.group.remove();
  glassOf.delete(element);
  glassObserver.unobserve(element);
  undrag.get(element)?.();
  undrag.delete(element);
  forgetRing(element);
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

const filmDepth = new Map<Group, number>();
let growing: HTMLElement | null = null;
let signing = false;
const restsAt = new WeakMap<HTMLElement, GrowthRect>();

function placeGlass(): void {
  placeGlassCards();
  if (filmDepth.size) (container as unknown as { _children: Group[] })._children.sort((a, b) => (filmDepth.get(a) ?? 0) - (filmDepth.get(b) ?? 0));
}

const surfaceOf = new WeakMap<HTMLElement, HTMLElement>();
const heirOf = new WeakMap<HTMLElement, HTMLElement>();

function standing(element: HTMLElement): HTMLElement {
  const heir = heirOf.get(element);
  return heir ? standing(heir) : element;
}

function pieceOf(element: HTMLElement): HTMLElement | null {
  return surfaceOf.get(element) ?? contentOf.get(element)?.card ?? null;
}

function wearSurface(slot: HTMLElement): () => void {
  const content = contentOf.get(slot);
  if (!content || !roomPose()) return () => undefined;
  const { card, html } = content;
  const surface = Object.assign(document.createElement("div"), { className: "growSurface" });
  html.host.prepend(surface);
  surfaceOf.set(slot, surface);
  card.dataset.morphing = "";
  return () => {
    surface.remove();
    surfaceOf.delete(slot);
    lookInside(html, null);
    delete card.dataset.morphing;
    card.style.removeProperty("opacity");
    card.style.clipPath = "";
  };
}

function poseGrowing(element: HTMLElement, squeeze: number): void {
  const pose = roomPose();
  const placed = glassOf.get(element);
  const content = contentOf.get(element);
  const surface = surfaceOf.get(element);
  if (!pose || !placed || !content || !surface) return;
  const { group, glass } = placed;
  const { card, html } = content;
  const origin = { x: pose.width / 2, y: pose.height / 2 };
  Object.assign(glass, { width: pose.width, height: pose.height, cornerRadius: pose.radius, origin, rotation: 0 });
  Object.assign(group, { x: pose.left, y: pose.top, origin, rotation: 0, scaleX: 1, scaleY: 1 });
  const scale = Math.min(squeeze, pose.width / html.width);
  Object.assign(html, { x: (pose.width - html.width * scale) / 2, y: 0, origin: { x: 0, y: 0 }, scaleX: scale, scaleY: scale, blur: 0 });
  Object.assign(surface.style, { left: `${-html.x / scale}px`, width: `${pose.width / scale}px`, height: `${pose.height / scale}px`, borderRadius: `${pose.radius / scale}px`, cornerShape: cornerShapeOf(pose.width, pose.height, pose.radius) });
  card.style.opacity = pose.opacity.toFixed(3);
  card.style.clipPath = clipTo({ left: -html.x / scale, top: 0, width: pose.width / scale, height: pose.height / scale, radius: (pose.radius / scale) * arcInsideSquircle }, { left: 0, top: 0, width: html.width, height: html.height });
  lookInside(html, pose.opacity);
}

const calmFrameMs = 32;
const calmInARow = 4;
const calmMostMs = 900;
const calmSwapMostMs = 300;

async function calmFrames(slot: HTMLElement, mostMs: number): Promise<void> {
  const began = performance.now();
  let before = began;
  let calm = 0;
  let room = "";
  while (calm < calmInARow && growing === slot && performance.now() - began < mostMs) {
    await nextFrame();
    const now = performance.now();
    const size = `${window.innerWidth},${window.innerHeight}`;
    calm = now - before < calmFrameMs && size === room ? calm + 1 : 0;
    before = now;
    room = size;
  }
}

async function growCard(slot: HTMLElement, from: HTMLElement | null = null): Promise<void> {
  const rests = () => restsAt.get(slot) ?? null;
  const at = from && restsAt.get(from);
  const face = from && contentOf.get(from)?.card;
  if (at && face) roomHolds(at, face);
  if (from) {
    heirOf.set(from, slot);
    dropSlots([from]);
  }
  const bare = wearSurface(slot);
  growing = slot;
  placeGlass();
  await calmFrames(slot, from ? calmSwapMostMs : calmMostMs);
  await roomGrowsInto(rests, contentOf.get(slot)?.card);
  if (growing === slot) growing = null;
  bare();
  placeGlass();
}

function placeGlassCards(): void {
  filmDepth.clear();
  const now = performance.now();
  const lean = push.lean();
  for (const [element, { group, glass }] of glassOf) {
    const rect = element.getBoundingClientRect();
    const width = rect.width ? element.offsetWidth : 0;
    const height = rect.width ? element.offsetHeight : 0;
    const drift = floatOf(element, now, lean);
    const centerX = rect.left + rect.width / 2 + drift.x;
    const centerY = rect.top + rect.height / 2 + drift.y;
    const flight = width ? ringPose(element, centerX, centerY) : null;
    const seen = lensPose(element, centerX, centerY, width, height, flight !== null || waiting.has(element));
    const shiftX = (flight?.offsetX ?? 0) + (seen?.offsetX ?? 0);
    const shiftY = (flight?.offsetY ?? 0) + (seen?.offsetY ?? 0);
    glass.width = width;
    glass.height = height;
    glass.cornerRadius = cardRadius;
    const pose = tiltAndShear((dragTilt(element) * Math.PI) / 180, dragShear(element));
    group.x = centerX - width / 2 + shiftX;
    group.y = centerY - height / 2 + shiftY;
    group.origin = { x: width / 2, y: height / 2 };
    const squeeze = (pressOf.get(element)?.value ?? 1) * Number(element.dataset.zoom ?? 1) * (flight?.scale ?? 1) * (seen?.scale ?? 1);
    group.rotation = pose.outer;
    group.scaleX = pose.scaleX * squeeze;
    group.scaleY = pose.scaleY * squeeze;
    if (flight) filmDepth.set(group, flight.order);
    const film = (globalThis as { __filmPose?: (element: HTMLElement) => { dx: number; dy: number; sx: number; sy: number; rot: number; z: number } | null }).__filmPose?.(element);
    if (film) {
      group.x += film.dx;
      group.y += film.dy;
      group.scaleX *= film.sx;
      group.scaleY *= film.sy;
      group.rotation += film.rot;
      filmDepth.set(group, film.z);
    }
    glass.x = 0;
    glass.y = 0;
    glass.origin = { x: width / 2, y: height / 2 };
    glass.rotation = pose.inner;
    const content = contentOf.get(element);
    if (content) {
      const { html, overhang } = content;
      const showing = rect.width > 0;
      markHost(html.host, "away", !showing);
      markHost(html.host, "still", waiting.has(element) || flight !== null);
      if (overhang) {
        overhang.x = centerX - overhang.width / 2 + shiftX;
        overhang.y = centerY - overhang.height / 2 + shiftY;
        overhang.origin = { x: overhang.width / 2, y: overhang.height / 2 };
        overhang.rotation = (dragTilt(element) * Math.PI) / 180;
        overhang.scaleX = squeeze;
        overhang.scaleY = squeeze;
        overhang.blur = (flight?.blur ?? 0) + (seen?.blur ?? 0);
        overhang.opacity = showing && !waiting.has(element) ? (flight?.badge ?? 1) * (seen?.opacity ?? 1) : 0;
      }
      html.x = (width - html.width) / 2;
      html.y = liveHomes.has(element) ? 0 : (height - html.height) / 2;
      html.origin = { x: html.width / 2, y: html.height / 2 };
      html.blur = (flight?.blur ?? 0) + (seen?.blur ?? 0);
      html.opacity = waiting.has(element) ? 0 : (flight?.opacity ?? 1) * (seen?.opacity ?? 1);
      html.scaleX = 1;
      html.scaleY = 1;
    }
    if (width) restsAt.set(element, { left: centerX + shiftX - (width * squeeze) / 2, top: centerY + shiftY - (height * squeeze) / 2, width: width * squeeze, height: height * squeeze, radius: cardRadius * squeeze });
    if (element === growing) poseGrowing(element, squeeze);
  }
}

const decodeLimitMs = 1500;
const snapshotLimitMs = 2500;
const snapshotPollMs = 50;
const besideMs = 110;
const afterDeckMs = 200;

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

function slotReady(slot: HTMLElement): Promise<void> {
  const content = contentOf.get(slot);
  if (!content) return Promise.resolve();
  wantInside(content.card);
  return picturesDecoded(content.card).then(() => snapshotLanded(content.html.host));
}

function holdBack(slot: HTMLElement): void {
  waiting.add(slot);
  const glass = glassOf.get(slot);
  if (glass) waitingRoom.add(glass.group);
}

function bringForward(slot: HTMLElement): void {
  if (!waiting.delete(slot)) return;
  const glass = glassOf.get(slot);
  if (glass) container.add(glass.group);
}

const grid = document.createElement("div");
grid.className = "appGrid";
const cardGrid = document.createElement("div");
cardGrid.className = "cardGrid";
cardGrid.hidden = true;
const leavingCards = document.createElement("div");
leavingCards.className = "leavingCards";
document.body.append(grid, leavingCards, cardGrid);

const cards = PLATFORM_BRANDS.map((brand) => {
  const card = mountAppCard(grid, brand, 0);
  const slot = addGlassCard(card.element, grid, ".appBadge");
  card.element.addEventListener("click", () => void openPlatform(brand.platform));
  return { card, slot };
});
async function countWaiting(): Promise<void> {
  const { counts } = await api<{ counts: Record<string, number> }>("/api/waiting");
  for (const { card } of cards) card.setCount(counts[card.brand.platform] ?? 0);
  placeGlass();
}
const platformSlots = () => cards.map(({ slot }) => slot);
let openSeq = 0;
const toldOut = new Set<string>();
let atHome = false;
let lifted: HTMLElement[] = [];
platformSlots().forEach(holdBack);
platformSlots().forEach(joinLens);
grid.hidden = true;

function dropSlots(slots: readonly HTMLElement[]): void {
  for (const slot of slots) {
    dropGlass(slot);
    slot.remove();
  }
}

function liftCards(kept: ReadonlySet<HTMLElement> = new Set()): void {
  const shown = ([...cardGrid.children] as HTMLElement[]).filter((element) => !kept.has(element)).map((element) => ({ element, seen: element.getBoundingClientRect(), goes: !glassOf.has(element) || waiting.has(element) }));
  for (const { element, seen, goes } of shown) {
    if (goes) {
      dropSlots([element]);
      continue;
    }
    unhover.get(element)?.();
    unhover.delete(element);
    resettle.delete(element);
    leavingCards.append(element);
    element.style.left = "0px";
    element.style.top = "0px";
    const now = element.getBoundingClientRect();
    element.style.left = `${seen.left - now.left}px`;
    element.style.top = `${seen.top - now.top}px`;
    lifted.push(element);
  }
}

function sendOff(turn: RingTurn): void {
  const going = lifted;
  lifted = [];
  void leave(going, turn).then(() => dropSlots(going));
}

function leaveHome(held = false): void {
  screenEntry.hidden = true;
  if (!atHome) return;
  atHome = false;
  const slots = platformSlots();
  if (slots.some((slot) => waiting.has(slot))) {
    grid.hidden = true;
    return;
  }
  void leave(slots, 1, held).then((finished) => {
    if (atHome || !finished.every(Boolean)) return;
    grid.hidden = true;
    slots.forEach(forgetRing);
    placeGlass();
  });
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

interface CardMaker {
  make: () => HTMLElement;
  offer: AskOffer | null;
  steady?: boolean;
}

interface Book {
  title: string;
  makers: CardMaker[];
  fresh: Map<number, HTMLElement>;
  sizes: CardSize[];
  align: PageAlign;
  pages: number[][];
  slots: Map<number, HTMLElement[]>;
  built: Map<number, Promise<HTMLElement[]>>;
  at: number;
  shown: number | null;
}

const measuredPerFrame = 6;
const replanMs = 220;
const pageRooms: Readonly<Record<PageAlign, { side: number; top: number; bottom: number }>> = { middle: { side: 48, top: 48, bottom: 48 }, top: { side: 32, top: 84, bottom: 128 }, around: { side: 48, top: 48, bottom: 48 } };
let book: Book | null = null;
let pageSeq = 0;
const measureRoom = document.createElement("div");
measureRoom.className = "measureRoom";
document.body.append(measureRoom);
const dots = mountPageDots((page) => {
  if (book && page !== book.at) void showPage(book, page, page > book.at ? 1 : -1);
});

function pageArea(align: PageAlign): PageArea {
  const room = pageRooms[align];
  const faded = Boolean(askedStart().ground);
  const side = faded ? fadeRoom(window.innerWidth) : Math.min(room.side, Math.max(16, window.innerWidth * 0.05));
  const most = align === "middle" ? window.innerHeight * 0.08 : Infinity;
  const least = faded ? fadeRoom(window.innerHeight) : 0;
  const top = Math.max(Math.min(room.top, most), least);
  const bottom = Math.max(Math.min(room.bottom, most), least);
  return { left: side, top, width: Math.max(1, window.innerWidth - side * 2), height: Math.max(1, window.innerHeight - top - bottom) };
}

function measureCard(card: HTMLElement): CardSize {
  const holder = document.createElement("div");
  holder.className = "cardSlot";
  holder.append(card);
  measureRoom.append(holder);
  const size = { width: card.offsetWidth, height: card.offsetHeight };
  card.remove();
  holder.remove();
  return size;
}

function layPage(open: Book, page: number): void {
  const cardsOn = open.pages[page] ?? [];
  const { zoom, spots } = arrangeCards(cardsOn.map((card) => open.sizes[card]!), pageArea(open.align), open.align);
  (open.slots.get(page) ?? []).forEach((slot, index) => {
    const size = open.sizes[cardsOn[index]!]!;
    slot.dataset.zoom = String(zoom);
    slot.style.left = `${spots[index]!.x - size.width / 2}px`;
    slot.style.top = `${spots[index]!.y - size.height / 2}px`;
  });
}

function buildPage(open: Book, page: number): Promise<HTMLElement[]> {
  const known = open.built.get(page);
  if (known) return known;
  const slots: HTMLElement[] = [];
  open.slots.set(page, slots);
  const building = (async () => {
    for (const card of open.pages[page] ?? []) {
      if (book !== open || open.slots.get(page) !== slots) break;
      const slot = addGlassCard(open.fresh.get(card) ?? open.makers[card]!.make(), cardGrid);
      open.fresh.delete(card);
      holdBack(slot);
      floatCard(slot);
      if (!open.makers[card]!.steady) joinLens(slot);
      resettle.set(slot, (size) => {
        open.sizes[card] = size;
        if (book === open) roomSize(roomFor(open));
        layPage(open, page);
      });
      slots.push(slot);
      layPage(open, page);
      placeGlass();
      await nextFrame();
    }
    return slots;
  })();
  open.built.set(page, building);
  return building;
}

function tellShowing(open: Book, page: number): void {
  const offers = (open.pages[page] ?? []).flatMap((card) => open.makers[card]?.offer ?? []);
  const of = open.pages.length > 1 ? ` (page ${page + 1} of ${open.pages.length})` : "";
  nameBack();
  showing({ title: `${open.title}${of}`, path: trail.map((stop) => stop.title), cards: offers.map(seenLine) });
}

function forgetPage(open: Book, page: number): void {
  open.slots.delete(page);
  open.built.delete(page);
}

function closeBook(): void {
  pageSeq += 1;
  book = null;
  dots.show(0, 0);
}

async function showPage(open: Book, page: number, turn: RingTurn): Promise<void> {
  const seq = ++pageSeq;
  const stale = () => seq !== pageSeq || book !== open;
  if (open.shown !== null) {
    forgetPage(open, open.shown);
    open.shown = null;
    liftCards(new Set([...open.slots.values()].flat()));
  }
  open.at = page;
  dots.show(open.pages.length, page);
  const slots = await buildPage(open, page);
  if (stale()) return;
  await Promise.all(slots.map(slotReady));
  if (stale()) return;
  const wait = lifted.length ? besideMs : grid.hidden ? 0 : afterDeckMs;
  const swapped = signing && lifted.length === 1 && slots.length === 1 ? lifted.pop()! : null;
  signing = false;
  sendOff(turn);
  letGo();
  open.shown = page;
  openingLanded();
  tellShowing(open, page);
  slots.forEach(bringForward);
  const grows = swapped || roomOpens() ? slots[0] : undefined;
  const landed = Promise.all([arrive(grows ? slots.slice(1) : slots, turn, wait), grows ? growCard(grows, swapped) : undefined]);
  placeGlass();
  await landed;
  if (stale()) return;
  for (const [other, held] of [...open.slots]) {
    if (Math.abs(other - page) < 2) continue;
    forgetPage(open, other);
    dropSlots(held);
  }
  for (const beside of [page + turn, page - turn]) {
    if (!open.pages[beside]) continue;
    const ready = await buildPage(open, beside);
    if (stale()) return;
    ready.forEach((slot) => void slotReady(slot));
  }
}

const besideOneCard = 72;
function roomFor({ makers, sizes, align }: Pick<Book, "makers" | "sizes" | "align">): RoomSize {
  if (onlyConnect(makers)) return !makers[0]!.steady || roomCanGrow() || roomGrown() ? "short" : "tall";
  return align !== "top" && sizes.length === 1 ? Math.ceil(sizes[0]!.height) + besideOneCard * 2 : "tall";
}

async function openBook(title: string, given: readonly CardMaker[], align: PageAlign, turn: RingTurn, seq: number, at = 0): Promise<void> {
  closeBook();
  const makers = [...given];
  const open: Book = { title, makers, fresh: new Map(), sizes: [], align, pages: [], slots: new Map(), built: new Map(), at: 0, shown: null };
  for (const [index, { make }] of makers.entries()) {
    const card = make();
    open.fresh.set(index, card);
    open.sizes.push(measureCard(card));
    if (index % measuredPerFrame < measuredPerFrame - 1) continue;
    await nextFrame();
    if (seq !== openSeq) return;
  }
  roomSize(roomFor(open));
  open.pages = align === "top" ? [makers.map((_, index) => index)] : planPages(open.sizes, pageArea(align), align);
  book = open;
  await showPage(open, Math.min(at, open.pages.length - 1), turn);
}

function addPages(open: Book, more: readonly CardMaker[]): void {
  if (book !== open || !more.length) return;
  const from = open.makers.length;
  const sizes = more.map(({ make }, index) => {
    const card = make();
    open.fresh.set(from + index, card);
    return measureCard(card);
  });
  open.makers.push(...more);
  open.sizes.push(...sizes);
  open.pages.push(...planPages(sizes, pageArea("middle"), "middle").map((cardsOn) => cardsOn.map((card) => card + from)));
  dots.show(open.pages.length, open.at);
  tellShowing(open, open.at);
  const beside = open.at + 1;
  if (open.pages[beside] && !open.built.has(beside)) void buildPage(open, beside).then((slots) => slots.forEach((slot) => void slotReady(slot)));
}

let replanning = 0;
function refitPages(): void {
  if (!book || roomFolded()) return;
  const open = book;
  for (const page of open.slots.keys()) layPage(open, page);
  placeGlass();
  window.clearTimeout(replanning);
  if (open.align === "top") return;
  replanning = window.setTimeout(() => {
    if (book !== open || open.shown === null || roomFolded()) return;
    const showing = open.pages[open.at] ?? [];
    const pages = planPages(open.sizes, pageArea(open.align), open.align);
    if (JSON.stringify(pages) === JSON.stringify(open.pages)) return;
    const page = Math.max(0, pages.findIndex((cardsOn) => cardsOn.includes(showing[0]!)));
    const kept = new Set(open.slots.get(open.shown));
    dropSlots([...open.slots.values()].flat().filter((slot) => !kept.has(slot)));
    open.slots.clear();
    open.built.clear();
    open.pages = pages;
    void showPage(open, page, 1);
  }, replanMs);
}
window.addEventListener("resize", refitPages);

function turnPage(by: 1 | -1): boolean {
  if (player.isOpen()) {
    player.step(by);
    return true;
  }
  if (!book?.pages[book.at + by]) return false;
  void showPage(book, book.at + by, by);
  return true;
}
const push = mountPush({ active: () => !cardGrid.hidden, turn: turnPage, ...(hosted() ? { keeps: (by) => player.isOpen() || Boolean(book?.pages[book.at + by]) } : {}) });

interface Stop {
  title: string;
  back: () => void;
}

let trail: Stop[] = [];

const openDeps = { open: (opening: Opening) => void openAround(opening), near: warmAround };
const makersOf = (found: readonly MapCard[], already: string | null = null): CardMaker[] => found.map((one) => ({ make: () => opensOnClick(renderCard(one), openingOf(one), openDeps, already), offer: offerOf(one) }));
const nameOfCard = (card: MapCard): string => offerOf(card).about.title;

function stopHere(): Stop | null {
  if (mapView.isOpen()) return { title: "The map", back: () => openMap() };
  if (!book) return null;
  const { title, makers, align, at } = book;
  if (player.isOpen()) return { title, back: player.pause() };
  return {
    title,
    back: () => {
      const seq = ++openSeq;
      closeBook();
      liftCards();
      void openBook(title, makers, align, -1, seq, at);
    },
  };
}

async function openAround(opening: Opening, loading: Promise<AroundCards> = loadAround(opening)): Promise<void> {
  const seq = ++openSeq;
  const { cards: found, later } = await loading.catch(() => ({ cards: [], later: null }));
  if (seq !== openSeq || !found.length) return;
  const center = found[0]!;
  const already = center.type === "talk" ? center.chatId : center.id;
  const stop = stopHere();
  if (stop) trail.push(stop);
  closeBook();
  liftCards();
  leaveHome(true);
  mapView.hide();
  cardGrid.hidden = false;
  await openBook(nameOfCard(center), makersOf(found, already), "around", 1, seq);
  const more = await later?.catch(() => []);
  if (more?.length && seq === openSeq && book) addPages(book, makersOf(more, already));
}

const signNow = new Map<string, ConnectView>();
function connectMaker(view: ConnectView): CardMaker {
  const now = () => signNow.get(view.platform) ?? view;
  return { make: () => renderConnectAsk(now(), (account) => {
    growRoom();
    void openConnectLive(now(), account);
  }), offer: connectOffer(view) };
}

async function openAlone(title: string, maker: CardMaker, keeps: boolean): Promise<void> {
  const seq = ++openSeq;
  const stop = keeps ? stopHere() : null;
  if (stop) trail.push(stop);
  closeBook();
  liftCards();
  leaveHome(true);
  mapView.hide();
  cardGrid.hidden = false;
  await openBook(title, [maker], "middle", 1, seq);
}

const onlyConnect = (makers: readonly CardMaker[]): boolean => makers.length === 1 && Boolean(makers[0]!.offer?.about.card.startsWith("connect:"));
const connectAlone = (): boolean => Boolean(book && onlyConnect(book.makers));

function openConnectLive(view: ConnectView, account: string): Promise<void> {
  const make = () => renderConnectLive(view, account, {
    changed: (next) => {
      signNow.set(next.platform, next);
      needs.again();
      if (book) showing({ title: book.title, path: [], cards: [seenLine(connectOffer(next))] });
    },
  });
  signing = roomHosted() && connectAlone();
  return openAlone(liveTitle(view), { make, offer: connectOffer({ ...view, account }), steady: true }, !connectAlone());
}

async function openConnect(start: ConnectStart): Promise<void> {
  try {
    const view = await readConnect(start.platform, start.account);
    signNow.delete(view.platform);
    if (view.account && (view.browser || view.step)) await openConnectLive(view, view.account);
    else await openAlone(`Sign in to ${view.label}`, connectMaker(view), false);
  } catch (error) {
    if (openingFailed(error instanceof Error ? error.message : String(error), () => void openConnect(start))) return;
    showPlatforms();
  }
}

async function openFirst(opening: Opening): Promise<void> {
  const again = () => void openFirst(opening);
  try {
    const found = await loadAround(opening);
    if (!found.cards.length && openingFailed("log has nothing stored for this yet.", again)) return;
    await openAround(opening, Promise.resolve(found));
  } catch (error) {
    if (openingFailed(error instanceof Error ? error.message : String(error), again)) return;
  }
  if (!book) showPlatforms();
}

function makerOfShown(card: OpenedCard): CardMaker {
  if ("map" in card) return makersOf([card.map])[0]!;
  return { make: () => opensOnClick(renderKit(card), card.chat ? { chat: card.chat } : null, openDeps), offer: kitOffer(card) };
}

async function openShown({ title, cards: given }: Shown): Promise<void> {
  const seq = ++openSeq;
  closeBook();
  liftCards();
  leaveHome(true);
  cardGrid.hidden = false;
  await gatherShown(given);
  if (seq === openSeq) await openBook(title, given.map(makerOfShown), "middle", 1, seq);
}

const mostBackLetters = 26;
const backBar = Object.assign(document.createElement("nav"), { className: "screenBar screenBack", hidden: true });
const backButton = Object.assign(document.createElement("button"), { type: "button" });
backButton.addEventListener("click", () => (mapView.isOpen() ? mapView.close() : stepBack()));
backBar.append(backButton);
document.body.append(backBar);

function nameBack(): void {
  backBar.hidden = !book || player.isOpen();
  const letters = [...(trail[trail.length - 1]?.title ?? "All apps")];
  backButton.textContent = `← ${letters.length > mostBackLetters ? `${letters.slice(0, mostBackLetters).join("")}…` : letters.join("")}`;
}

function stepBack(): void {
  const stop = trail.pop();
  if (!stop) return showPlatforms();
  stop.back();
}

const openingOfShown = ({ person, chatId }: ShownCard): Opening | null => (person ? { person } : chatId ? { chatId } : null);

function showScreen(shown: ShownCard[], turn: RingTurn, title: string): void {
  const seq = ++openSeq;
  liftCards();
  leaveHome(true);
  cardGrid.hidden = false;
  if (!shown.length) {
    openingLanded();
    void roomGrowsInto(wholeRoom);
    return closeBook();
  }
  const makers = shown.map((one) => {
    const element = one.offer ? opensOnClick(one.element, openingOfShown(one), openDeps) : one.element;
    return { make: () => element, offer: one.offer };
  });
  void openBook(title, makers, "top", turn, seq);
}

const player = mountScreenPlayer({ show: showScreen, left: showPlatforms, opening: () => leaveHome(true) });
const spokenIn: ReadonlySet<string> = new Set(["message", "mention", "reply"]);
const glassAfterMs = 1200;
const live = mountLive({
  draw: async (screen) => {
    const chatId = spokenIn.has(screen.example?.action ?? "") ? screen.example?.place?.chatId : null;
    const key = chatId ? `chat:${chatId}` : screen.example!.id;
    const deps = { ...openDeps, open: (opening: Opening) => {
      live.drop(key);
      void openAround(opening);
    } };
    const talk = chatId ? (await loadAround({ chatId }).catch(() => null))?.cards.find((one) => one.type === "talk" && one.chatId === chatId) : null;
    if (talk) return { key, card: opensOnClick(renderCard(talk), openingOf(talk), deps) };
    await gatherNotice(screen);
    const shown = noticeCard(screen);
    return { key, card: opensOnClick(shown.element, openingOfShown(shown), deps) };
  },
  overMap: () => mapView.isOpen(),
  add: (card, parent) => {
    if (mapView.isOpen()) {
      const slot = Object.assign(document.createElement("div"), { className: "cardSlot" });
      slot.dataset.flat = "";
      slot.append(card);
      parent.append(slot);
      slot.style.width = `${card.offsetWidth}px`;
      slot.style.height = `${card.offsetHeight}px`;
      wantInside(card);
      return slot;
    }
    const home = glassScene.add(new Container({ ...glassOptions, zIndex: liveOver, opacity: 0 }));
    const slot = addGlassCard(card, parent, undefined, home);
    liveHomes.set(slot, home);
    return slot;
  },
  drop: (slot) => {
    if ("flat" in slot.dataset) return forgetInside(slot);
    dropGlass(slot);
    liveHomes.get(slot)?.remove();
    liveHomes.delete(slot);
  },
  pose: (slot, { depth, zoom, opacity }) => {
    if ("flat" in slot.dataset) return void Object.assign(slot.style, { scale: String(zoom), opacity: String(opacity), zIndex: String(liveOver - 1 - depth) });
    slot.dataset.zoom = String(zoom);
    const home = liveHomes.get(slot);
    if (home) Object.assign(home, { zIndex: liveOver - 1 - depth, opacity });
  },
  ready: (slot) => ("flat" in slot.dataset ? picturesDecoded(slot) : slotReady(slot)),
});
const screenEntry = document.createElement("nav");
screenEntry.className = "screenBar screenEntry";
screenEntry.hidden = true;
const screenButton = Object.assign(document.createElement("button"), { type: "button", textContent: "Every notification" });
screenButton.addEventListener("click", () => void player.go("twitter", 0));
const mapView = mountMapView({ left: showPlatforms, seen: showing });
const mapButton = Object.assign(document.createElement("button"), { type: "button", textContent: "Map" });
function openMap(asked: Pick<MapStart, "find" | "group"> = {}): Promise<void> {
  openSeq += 1;
  leaveHome();
  showAddress("?map");
  backBar.hidden = false;
  backButton.textContent = "← All apps";
  showing({ title: "The map of everything log remembers", path: [], cards: [] });
  placeGlass();
  openingLanded();
  void roomGrowsInto(wholeRoom);
  roomSize("tall");
  return mapView.open(asked);
}
mapButton.addEventListener("click", () => void openMap());
screenEntry.append(mapButton, screenButton);
document.body.append(screenEntry);

function showPlatforms(): void {
  roomSize("tall");
  const seq = ++openSeq;
  trail = [];
  closeBook();
  liftCards();
  const wait = lifted.length ? afterDeckMs : 0;
  sendOff(-1);
  cardGrid.hidden = true;
  grid.hidden = false;
  screenEntry.hidden = false;
  showAddress(location.pathname);
  backBar.hidden = true;
  showing({ title: "The list of apps", path: [], cards: [] });
  void countWaiting().catch(() => undefined);
  const slots = platformSlots();
  if (!atHome) slots.filter((slot) => !inRing(slot)).forEach(holdBack);
  atHome = true;
  placeGlass();
  void Promise.all(slots.map(slotReady)).then(() => {
    if (seq !== openSeq) return;
    openingLanded();
    void roomGrowsInto(wholeRoom);
    slots.forEach(bringForward);
    void arrive(slots, -1, wait);
    placeGlass();
  });
}

async function openPlatform(platform: Platform): Promise<void> {
  const seq = ++openSeq;
  trail = [];
  closeBook();
  liftCards();
  leaveHome(true);
  cardGrid.hidden = false;
  placeGlass();
  try {
    const [found, sign] = await Promise.all([loadCards(platform), readConnect(platform).catch(() => null)]);
    if (seq !== openSeq) return;
    if (sign) signNow.delete(sign.platform);
    const first = sign && needsSignIn(sign) ? [connectMaker(sign)] : [];
    if (!found.length && !first.length) {
      letGo();
      cardGrid.append(Object.assign(document.createElement("div"), { className: "cardEmpty", textContent: "Nothing stored yet" }));
      return;
    }
    await openBook(PLATFORM_BRANDS.find((brand) => brand.platform === platform)?.label ?? platform, [...first, ...makersOf(found)], "middle", 1, seq);
  } catch (error) {
    if (seq !== openSeq) return;
    letGo();
    cardGrid.append(Object.assign(document.createElement("div"), { className: "cardEmpty", textContent: error instanceof Error ? error.message : String(error) }));
  }
  placeGlass();
}

function leaveCards(event: MouseEvent | KeyboardEvent): void {
  if (roomFolded()) return;
  const escaped = event instanceof KeyboardEvent && event.key === "Escape";
  if (cardGrid.hidden) return void (escaped && foldRoom());
  if (event instanceof KeyboardEvent ? !escaped : event.target !== cardGrid) return;
  if (player.isOpen()) player.close();
  else if (trail.length || !foldRoom()) stepBack();
}
cardGrid.addEventListener("click", leaveCards);

const pageKeys: Readonly<Record<string, 1 | -1>> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
const sideKeys: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowLeft: -1 };
function turnByKey(event: KeyboardEvent): void {
  if (cardGrid.hidden) return;
  const by = pageKeys[event.key] ?? (player.isOpen() ? undefined : sideKeys[event.key]);
  if (by) turnPage(by);
}
window.addEventListener("keydown", turnByKey);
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
const mapAlone = (): boolean => mapView.isOpen() && !live.busy();

function easeLight(): void {
  const now = performance.now();
  if (roomFolded()) return void (lastFrame = now);
  if (mapAlone()) {
    mapView.tick(Math.min(64, now - lastFrame));
    lastFrame = now;
    return;
  }
  container.lightDirection += (lightTarget - container.lightDirection) * 0.08;
  tickHover(Math.min(64, now - lastFrame));
  tickFloatPanel(Math.min(64, now - lastFrame));
  mapView.tick(Math.min(64, now - lastFrame));
  if (easePresses(Math.min(64, now - lastFrame))) placeGlass();
  const seeing = tickLens(Math.min(64, now - lastFrame));
  const leaned = push.tick(Math.min(64, now - lastFrame));
  const dealt = live.tick(Math.min(64, now - lastFrame));
  if (tickRing(performance.now()) || leaned || seeing || growing || dealt || floating()) placeGlass();
  tickOver(glassScene);
  tickLightRing();
  lastFrame = now;
}
window.addEventListener("pointermove", aimLight);
const stopWatching = watchPointer();

function frontSlot(): HTMLElement | null {
  if (mapView.isOpen() || cardGrid.hidden || !book || book.shown === null) return null;
  return book.slots.get(book.shown)?.[0] ?? null;
}
showsIn({
  front: () => {
    const slot = frontSlot();
    return slot ? (restsAt.get(slot) ?? null) : wholeRoom();
  },
  leaves: () => {
    const slot = frontSlot();
    const card = slot && contentOf.get(slot)?.card;
    if (!slot || !card || book!.slots.get(book!.shown!)!.length > 1) return null;
    let bare = (): void => undefined;
    return {
      body: card,
      begin: () => {
        bare = wearSurface(slot);
        growing = slot;
        placeGlass();
      },
      done: () => {
        if (growing === slot) growing = null;
        bare();
        placeGlass();
      },
    };
  },
  returns: () => {
    const slot = frontSlot();
    void (slot ? growCard(slot) : roomGrowsInto(wholeRoom));
  },
});

const asked = askedStart();
const mapFirst = Boolean(asked.map) && !asked.connect && !asked.shown?.cards.length;
let glassOn = false;

async function mapQuiet(): Promise<void> {
  let movedAt = performance.now();
  const moved = () => (movedAt = performance.now());
  const moves = ["pointermove", "pointerdown", "wheel", "keydown"] as const;
  for (const move of moves) window.addEventListener(move, moved, { capture: true, passive: true });
  while (mapView.isOpen() && performance.now() - movedAt < glassAfterMs) await new Promise((resolve) => setTimeout(resolve, 100));
  for (const move of moves) window.removeEventListener(move, moved, { capture: true });
}

function tickAlone(): void {
  if (glassOn) return;
  easeLight();
  requestAnimationFrame(tickAlone);
}

if (mapFirst) {
  tickAlone();
  await openMap(asked);
  await mapQuiet();
}
const stop = await startGlassStage(canvas, glassScene, easeLight, placeGlass);
glassOn = true;
Object.assign(globalThis, { __filmPlace: placeGlass, __filmScreen: player.go, __filmStep: player.step, __live: live, __map: mapView });
const needs = watchNeeds((found) => {
  const out = new Set(found.map((need) => need.platform));
  for (const { card } of cards) card.setSignedOut(out.has(card.brand.platform));
  for (const need of found) {
    const id = `signedOut:${need.platform}:${need.account}`;
    if (toldOut.has(id)) continue;
    toldOut.add(id);
    if (asked.connect?.platform === need.platform) continue;
    live.showCard(id, renderConnectAsk(viewOfNeed(need), (account) => {
      live.drop(id);
      void openConnectLive(viewOfNeed(need), account);
    }));
  }
  placeGlass();
});
const askedScreen = asked.screen?.split("/");
const askedPlatform = PLATFORM_BRANDS.find((brand) => brand.platform === askedScreen?.[0])?.platform;
if (mapFirst) placeGlass();
else if (asked.connect) void openConnect(asked.connect);
else if (asked.shown?.cards.length) void openShown(asked.shown);
else if (asked.person || asked.chatId) void openFirst(asked.person ? { person: asked.person } : { chatId: asked.chatId! });
else if (askedPlatform) void player.go(askedPlatform, /^\d+$/.test(askedScreen?.[1] ?? "") ? Number(askedScreen![1]) : (askedScreen?.[1] ?? 0));
else showPlatforms();
Object.assign(globalThis, { setPlatformCount: (platform: string, count: number) => cards.find(({ card }) => card.brand.platform === platform)?.card.setCount(count) });

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.dispose(() => {
    stop();
    player.remove();
    live.remove();
    needs.remove();
    mapView.remove();
    screenEntry.remove();
    backBar.remove();
    style.remove();
    glassObserver.disconnect();
    window.removeEventListener("keydown", leaveCards);
    window.removeEventListener("keydown", turnByKey);
    window.removeEventListener("resize", refitPages);
    push.remove();
    stopWatching();
    dots.remove();
    measureRoom.remove();
    grid.remove();
    cardGrid.remove();
    leavingCards.remove();
    cardStyle.remove();
    window.removeEventListener("pointermove", aimLight);
  });
}
