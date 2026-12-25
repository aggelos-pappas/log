import { glassKept } from "../placedCards.ts";
import { Container, Glass, Group, Html, type Scene } from "@liquid-dom/core";
import { AnimationManager, Easing, easing, spring } from "@liquid-dom/layout/animation";
import { cardRadius } from "../appCard.ts";
import { panelGlass } from "../look/index.ts";
import { swapPictures } from "../glassContent.ts";

export const floatPanelCss = `.floatMeasure{position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;width:max-content}`;

const blobRadius = 60;
const enteringScale = 0.92;
const enteringBlur = 12;
const leavingBlur = 12;
const leavingScale = 0.96;
const widthTransition = spring({ stiffness: 520, damping: 24 });
const heightTransition = spring({ stiffness: 340, damping: 15 });
const blobTransition = spring({ stiffness: 700, damping: 34 });
const settleRadiusTransition = spring({ stiffness: 320, damping: 16 });
const enterScaleTransition = spring({ stiffness: 480, damping: 22 });
const enterBlurTransition = easing({ duration: 0.22, ease: Easing.easeOut });
const enterOpacityTransition = spring({ stiffness: 420, damping: 34 });
const leaveTransition = easing({ duration: 0.14, ease: Easing.easeIn });

let host: Container | null = null;
let manager: AnimationManager | null = null;
let group: Group | null = null;
let glass: Glass | null = null;
let html: Html | null = null;
let measure: HTMLElement | null = null;

const shape = { width: 0, height: 0, radius: cardRadius };
const face = { scale: 1, blur: 0, opacity: 0 };
const anchor = { x: 0, y: 0 };
let contentWidth = 0;
let contentHeight = 0;
let visible = false;
let unswap: (() => void) | null = null;

function swapContent(content: HTMLElement): void {
  unswap?.();
  unswap = swapPictures(content);
  for (const img of content.querySelectorAll("img")) {
    if (img.complete) continue;
    img.addEventListener("load", () => html?.refresh(), { once: true });
    void img.decode().then(() => html?.refresh()).catch(() => undefined);
  }
}

export function initFloatPanel(scene: Scene): void {
  host = scene.add(new Container({ blur: 18, spacing: 28, tint: panelGlass, zIndex: 1000 }));
  glassKept.add(host);
  manager = new AnimationManager();
  measure = document.createElement("div");
  measure.className = "floatMeasure";
  document.body.append(measure);
}

function ensureGlass(): void {
  if (group || !host) return;
  group = host.add(new Group());
  glass = group.add(new Glass({ cornerRadius: cardRadius }));
}

export function openFloatPanel(content: HTMLElement, x: number, y: number): void {
  if (!host || !manager || !measure) return;
  ensureGlass();
  anchor.x = x;
  anchor.y = y;
  measure.replaceChildren(content);
  swapContent(content);
  contentWidth = Math.max(1, content.offsetWidth);
  contentHeight = Math.max(1, content.offsetHeight);
  const fresh = !visible;
  visible = true;
  if (!html) {
    html = glass!.add(new Html({ width: contentWidth, height: contentHeight, element: content }));
  } else {
    html.setElement(content);
  }
  manager.stop(shape);
  manager.stop(face);
  if (fresh) {
    shape.width = Math.min(contentWidth, 64);
    shape.height = Math.min(contentHeight, 48);
    shape.radius = blobRadius;
    face.scale = enteringScale;
    face.blur = enteringBlur;
    face.opacity = 0;
    void manager.animate(shape, { radius: blobRadius }, blobTransition).finished.then(() => {
      if (visible) void manager!.animate(shape, { radius: cardRadius }, settleRadiusTransition);
    });
    void manager.animate(shape, { width: contentWidth }, widthTransition);
    void manager.animate(shape, { height: contentHeight }, heightTransition);
    void manager.animate(face, { scale: 1 }, enterScaleTransition);
    void manager.animate(face, { blur: 0 }, enterBlurTransition);
    void manager.animate(face, { opacity: 1 }, enterOpacityTransition);
  } else {
    shape.width = contentWidth;
    shape.height = contentHeight;
    shape.radius = cardRadius;
    void manager.animate(face, { scale: 1, blur: 0, opacity: 1 }, enterOpacityTransition);
  }
}

function emptyPanel(): void {
  html?.setElement(null);
  if (glass) {
    glass.width = 0;
    glass.height = 0;
  }
}

export function dropFloatPanel(): void {
  if (!manager || (!visible && face.opacity <= 0)) return;
  visible = false;
  manager.stop(shape);
  manager.stop(face);
  face.opacity = 0;
  if (html) html.opacity = 0;
  emptyPanel();
}

export function closeFloatPanel(): void {
  if (!visible || !manager) return;
  visible = false;
  manager.stop(face);
  void manager.animate(face, { opacity: 0, blur: leavingBlur, scale: leavingScale }, leaveTransition).finished.then(() => {
    if (!visible) emptyPanel();
  });
}

export function panelHasPointer(x: number, y: number): boolean {
  if (!visible || shape.width <= 0) return false;
  const left = group ? group.x : 0;
  const top = group ? group.y : 0;
  return x >= left && x <= left + shape.width && y >= top && y <= top + shape.height;
}

export function tickFloatPanel(delta: number): void {
  if (!manager) return;
  manager.tick(delta);
  if (!group || !glass || !html) return;
  if (!visible && face.opacity < 0.01) {
    glass.width = 0;
    glass.height = 0;
    return;
  }
  glass.width = shape.width;
  glass.height = shape.height;
  glass.cornerRadius = Math.min(shape.radius, shape.width / 2, shape.height / 2);
  const margin = 12;
  const gap = 16;
  let left = anchor.x - shape.width / 2;
  left = Math.max(margin, Math.min(window.innerWidth - shape.width - margin, left));
  let top = anchor.y + gap;
  if (top + shape.height > window.innerHeight - margin) top = Math.max(margin, anchor.y - shape.height - gap);
  group.x = left;
  group.y = top;
  group.origin = { x: shape.width / 2, y: shape.height / 2 };
  html.width = contentWidth;
  html.height = contentHeight;
  html.x = (shape.width - contentWidth) / 2;
  html.y = (shape.height - contentHeight) / 2;
  html.origin = { x: contentWidth / 2, y: contentHeight / 2 };
  html.scaleX = face.scale;
  html.scaleY = face.scale;
  html.blur = Math.max(0, face.blur);
  html.opacity = Math.max(0, Math.min(1, face.opacity));
}
