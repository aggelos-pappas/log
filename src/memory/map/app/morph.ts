import { Container, Glass, Group, Html, Scene as GlassScene } from "@liquid-dom/core";
import { AnimationManager, Easing, easing, spring } from "@liquid-dom/layout/animation";
import { appCardStyle, cardRadius, mountAppCard } from "./appCard.ts";
import { PLATFORM_BRANDS } from "./platformBrands.ts";
import { cardsCss, loadCards, renderCard } from "./cards/index.ts";
import { holdInside, insideCss, type InsideReveal } from "./revealInside.ts";
import { makeHoverable, tickHover } from "./hover.ts";
import { tickReveal } from "./reveal.ts";
import { startGlassStage } from "./glassStage.ts";
import { glassContentCss, swapPictures } from "./glassContent.ts";
import type { MapCard } from "./cards/types.ts";

interface MorphState {
  width: number;
  height: number;
  radius: number;
}

interface FaceState {
  scale: number;
  blur: number;
  opacity: number;
}

interface Face {
  holder: HTMLElement;
  html: Html;
  state: FaceState;
  overhang: HTMLElement;
  overhangInside: InsideReveal;
  width: number;
  height: number;
}

const enteringScale = 0.94;
const enteringBlur = 12;
const leavingScale = 0.96;
const leavingBlur = 12;
const blobRadius = 64;
const widthTransition = spring({ stiffness: 520, damping: 24 });
const heightTransition = spring({ stiffness: 340, damping: 15 });
const blobTransition = spring({ stiffness: 700, damping: 34 });
const settleRadiusTransition = spring({ stiffness: 320, damping: 16 });
const resizeTransition = spring({ stiffness: 420, damping: 26 });
const enterScaleTransition = spring({ stiffness: 480, damping: 22 });
const enterBlurTransition = easing({ duration: 0.22, ease: Easing.easeOut });
const enterOpacityTransition = spring({ stiffness: 420, damping: 34 });
const leaveTransition = easing({ duration: 0.14, ease: Easing.easeIn });
const overhangSelector = ".appBadge";
const settleQuietMs = 300;
const settlePollMs = 100;
const settleLimitMs = 3000;
const contentStartsAt = 0.25;
const insideStartsAt = 0.25;

const style = document.createElement("style");
style.textContent = `${cardsCss}
${insideCss}
.morphStage{position:fixed;left:50%;top:50%;translate:-50% -50%;cursor:pointer;user-select:none}
.morphFace{width:max-content}
.morphFace > *{pointer-events:none}
.morphMeasure{position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none}
[data-html-in-canvas-host] *{pointer-events:none!important}
.morphOverhang{position:fixed;pointer-events:none;font-family:"Satoshi",sans-serif}
${glassContentCss}
.morphEmpty{color:rgba(255,255,255,.6);font:500 15px "Satoshi",sans-serif;padding:18px 24px}`;
document.head.append(style);
const cardStyle = appCardStyle();

const canvas = document.querySelector<HTMLCanvasElement>("#mapCanvas")!;
const glassOptions = { blur: 12, spacing: 28, tint: { r: 1, g: 1, b: 1, a: 0.06 } };
const glassScene = new GlassScene();
const container = glassScene.add(new Container(glassOptions));
const group = container.add(new Group());
const glass = group.add(new Glass({ cornerRadius: cardRadius }));

const stage = document.createElement("div");
stage.className = "morphStage";
document.body.append(stage);

const manager = new AnimationManager();
const shape: MorphState = { width: 0, height: 0, radius: cardRadius };
const faces = new Set<Face>();
const growthWatchers = new Set<() => void>();
let current: Face | null = null;
let showingCard = false;
let morphing = false;

function paintOverhang(face: Face): void {
  const { overhang, state } = face;
  const rect = stage.getBoundingClientRect();
  const width = face.width * state.scale;
  const height = face.height * state.scale;
  overhang.style.left = `${rect.left + rect.width / 2 - width / 2}px`;
  overhang.style.top = `${rect.top + rect.height / 2 - height / 2}px`;
  overhang.style.width = `${width}px`;
  overhang.style.height = `${height}px`;
  overhang.style.opacity = String(Math.max(0, Math.min(1, state.opacity)));
  overhang.style.filter = state.blur < 0.05 ? "" : `blur(${state.blur}px)`;
}

function paintFace(face: Face): void {
  paintOverhang(face);
  const { html, state } = face;
  html.width = face.width;
  html.height = face.height;
  html.x = (shape.width - face.width) / 2;
  html.y = (shape.height - face.height) / 2;
  html.origin = { x: face.width / 2, y: face.height / 2 };
  html.scaleX = state.scale;
  html.scaleY = state.scale;
  html.blur = Math.max(0, state.blur);
  html.opacity = Math.max(0, Math.min(1, state.opacity));
}

function place(): void {
  stage.style.width = `${shape.width}px`;
  stage.style.height = `${shape.height}px`;
  stage.style.borderRadius = `${shape.radius}px`;
  const rect = stage.getBoundingClientRect();
  glass.width = shape.width;
  glass.height = shape.height;
  glass.cornerRadius = Math.min(shape.radius, shape.width / 2, shape.height / 2);
  group.x = rect.left + rect.width / 2 - shape.width / 2;
  group.y = rect.top + rect.height / 2 - shape.height / 2;
}

function platformFace(): HTMLElement {
  const holder = document.createElement("div");
  const brand = PLATFORM_BRANDS.find((one) => one.platform === "twitter")!;
  mountAppCard(holder, brand, 1);
  return holder;
}

function cardFace(card: MapCard | null): HTMLElement {
  const holder = document.createElement("div");
  holder.append(card ? renderCard(card) : Object.assign(document.createElement("div"), { className: "morphEmpty", textContent: "Nothing stored yet" }));
  return holder;
}

const measure = document.createElement("div");
measure.className = "morphMeasure";
document.body.append(measure);

function settled(holder: HTMLElement): boolean {
  const loading = holder.querySelector("[data-state='loading']");
  const pending = [...holder.querySelectorAll("img")].some((img) => !img.complete);
  return !loading && !pending;
}

async function prepare(holder: HTMLElement): Promise<void> {
  holder.className = "morphFace";
  measure.append(holder);
  const began = performance.now();
  let size = "";
  let quietSince = performance.now();
  while (performance.now() - began < settleLimitMs) {
    const next = `${holder.offsetWidth}x${holder.offsetHeight}`;
    if (next !== size) {
      size = next;
      quietSince = performance.now();
    }
    if (settled(holder) && performance.now() - quietSince >= settleQuietMs) break;
    await new Promise((resolve) => setTimeout(resolve, settlePollMs));
  }
  swapPictures(holder);
  await Promise.all([...holder.querySelectorAll("img")].map((img) => img.decode().catch(() => undefined)));
}

const faceObserver = new ResizeObserver(() => {
  if (!current || morphing || !current.holder.offsetWidth) return;
  current.width = current.holder.offsetWidth;
  current.height = current.holder.offsetHeight;
  manager.animate(shape, { width: current.width, height: current.height }, resizeTransition);
});

function show(holder: HTMLElement, entering: boolean): Face {
  const width = holder.offsetWidth;
  const height = holder.offsetHeight;
  const overhang = document.createElement("div");
  overhang.className = "morphOverhang";
  overhang.append(...holder.querySelectorAll(overhangSelector));
  document.body.append(overhang);
  const overhangInside = holdInside(overhang);
  const html = glass.add(new Html({ width, height, element: holder }));
  const face: Face = {
    holder,
    html,
    state: entering ? { scale: enteringScale, blur: enteringBlur, opacity: 0 } : { scale: 1, blur: 0, opacity: 1 },
    overhang,
    overhangInside,
    width,
    height,
  };
  faces.add(face);
  paintFace(face);
  return face;
}

function retire(face: Face): void {
  face.overhangInside.stop();
  faceObserver.unobserve(face.holder);
  manager.stop(face.state);
  void manager.animate(face.state, { opacity: 0, blur: leavingBlur, scale: leavingScale }, leaveTransition).finished.then(() => {
    faces.delete(face);
    face.html.remove();
    face.overhang.remove();
  });
}

function morphTo(holder: HTMLElement): void {
  const leaving = current;
  const face = show(holder, true);
  current = face;
  morphing = true;
  if (leaving) retire(leaving);
  const target = { width: face.width, height: face.height };
  const start = { width: shape.width, height: shape.height };
  let contentStarted = false;
  let insideStarted = false;
  let resolveContent: () => void = () => undefined;
  const content = new Promise<void>((resolve) => (resolveContent = resolve));
  const shaping = Promise.all([
    manager.animate(shape, { width: target.width }, widthTransition).finished,
    manager.animate(shape, { height: target.height }, heightTransition).finished,
    manager.animate(shape, { radius: blobRadius }, blobTransition).finished.then(() => manager.animate(shape, { radius: cardRadius }, settleRadiusTransition).finished),
  ]);
  const progressOf = () => {
    const spanWidth = target.width - start.width;
    const spanHeight = target.height - start.height;
    const span = Math.abs(spanWidth) > Math.abs(spanHeight) ? [shape.width - start.width, spanWidth] : [shape.height - start.height, spanHeight];
    return Math.abs(span[1]) < 1 ? 1 : span[0] / span[1];
  };
  const watchGrowth = () => {
    const progress = progressOf();
    if (!contentStarted && progress >= contentStartsAt) {
      contentStarted = true;
      void Promise.all([
        manager.animate(face.state, { scale: 1 }, enterScaleTransition).finished,
        manager.animate(face.state, { blur: 0 }, enterBlurTransition).finished,
        manager.animate(face.state, { opacity: 1 }, enterOpacityTransition).finished,
      ]).then(resolveContent);
    }
    if (!insideStarted && progress >= insideStartsAt) {
      insideStarted = true;
      face.overhangInside.start();
    }
  };
  growthWatchers.add(watchGrowth);
  void Promise.all([shaping, content]).then(() => {
    growthWatchers.delete(watchGrowth);
    if (current !== face) return;
    morphing = false;
    faceObserver.observe(face.holder);
  });
}

const cards = await loadCards("twitter").catch(() => [] as MapCard[]);
const picked = cards.length ? cards[Math.floor(Math.random() * cards.length)] : null;

const firstHolder = platformFace();
await prepare(firstHolder);
const first = show(firstHolder, false);
current = first;
shape.width = first.width;
shape.height = first.height;
first.overhangInside.start();
faceObserver.observe(first.holder);

let preparing = false;
stage.addEventListener("click", () => {
  if (preparing) return;
  preparing = true;
  showingCard = !showingCard;
  const holder = showingCard ? cardFace(picked) : platformFace();
  void prepare(holder).then(() => {
    preparing = false;
    morphTo(holder);
  });
});
const unhover = makeHoverable(stage, group, glassScene, container, glassOptions);

let lastFrame = performance.now();

function frame(): void {
  const now = performance.now();
  const delta = Math.min(64, now - lastFrame);
  lastFrame = now;
  tickHover(delta);
  tickReveal(delta);
  manager.tick(delta);
  for (const watch of growthWatchers) watch();
  for (const face of faces) paintFace(face);
  place();
}

const stop = await startGlassStage(canvas, glassScene, frame, place);

if (import.meta.hot) {
  import.meta.hot.accept();
  import.meta.hot.dispose(() => {
    stop();
    unhover();
    faceObserver.disconnect();
    stage.remove();
    measure.remove();
    style.remove();
    cardStyle.remove();
  });
}
