import { Container, flattenContainerGlasses, flattenGlassHtml, flattenSceneLayers, Html, type Scene } from "../../../../vendor/liquidDom/packages/core/src/scene.ts";
import { multiplyMatrices } from "../../../../vendor/liquidDom/packages/core/src/matrix.ts";
import { cornerShapeOf } from "./cornerShape.ts";

type Matrix = Parameters<typeof multiplyMatrices>[0];

interface Placed {
  html: Html;
  at: Matrix;
  opacity: number;
  radius: number;
  room: { width: number; height: number } | null;
}

const hiddenBelow = 0.004;
export const arcInsideSquircle = 0.5;
const inside = new WeakMap<Html, number>();

export const glassKept = new WeakSet<Container>();

export function lookInside(html: Html, opacity: number | null): void {
  if (opacity === null) inside.delete(html);
  else inside.set(html, opacity);
}

function placedIn(scene: Scene): Placed[] {
  const placed: Placed[] = [];
  for (const { child, transform } of flattenSceneLayers(scene)) {
    if (child instanceof Html) {
      placed.push({ html: child, at: transform, opacity: child.opacity, radius: 0, room: null });
      continue;
    }
    if (!(child instanceof Container)) continue;
    for (const { glass, transform: inContainer } of flattenContainerGlasses(child)) {
      if (glass.width <= 0 || glass.height <= 0) continue;
      const glassAt = multiplyMatrices(transform, inContainer);
      for (const { html, transform: inGlass } of flattenGlassHtml(glass)) placed.push({ html, at: multiplyMatrices(glassAt, inGlass), opacity: html.opacity * child.opacity, radius: glass.cornerRadius, room: glass });
    }
  }
  return placed.filter(({ html }) => html.width > 0 && html.height > 0);
}

export function placeOf(scene: Scene, html: unknown): { at: Matrix; opacity: number; blur: number; seen: SeenPart | null } | null {
  const found = placedIn(scene).find((one) => one.html === html);
  if (!found) return null;
  return { at: found.at, opacity: found.opacity * (inside.get(found.html) ?? 1), blur: found.html.blur, seen: seenPart(found) };
}

function setStyle(host: HTMLElement, name: string, value: string): void {
  if (host.style.getPropertyValue(name) !== value) host.style.setProperty(name, value);
}

export interface SeenPart {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

function seenPart({ html, radius, room }: Placed): SeenPart | null {
  const { x = 0, y = 0, width, height, scaleX = 1, scaleY = 1 } = html;
  if (!room) return null;
  const seen = { width: room.width / scaleX, height: room.height / scaleY };
  if (width - seen.width < 1 && height - seen.height < 1) return null;
  return { left: -x / scaleX, top: -y / scaleY, ...seen, radius: (radius / scaleX) * arcInsideSquircle };
}

export function clipTo(seen: SeenPart | null, { left, top, width, height }: Omit<SeenPart, "radius">): string {
  if (!seen) return "none";
  const insets = [seen.top - top, left + width - seen.left - seen.width, top + height - seen.top - seen.height, seen.left - left].map((inset) => `${inset.toFixed(1)}px`);
  return `inset(${insets.join(" ")} round ${seen.radius.toFixed(1)}px)`;
}

export class PlacedCards {
  private readonly room = document.createElement("div");
  private shown = new Set<HTMLElement>();

  constructor(private readonly landed: (host: HTMLElement) => void) {
    this.room.className = "placedCards";
    this.room.toggleAttribute("data-html-in-canvas-host", true);
    this.room.style.cssText = "position:fixed;inset:0;z-index:2;pointer-events:none;overflow:hidden";
    document.body.append(this.room);
  }

  rest(resting: boolean): void {
    setStyle(this.room, "visibility", resting ? "hidden" : "visible");
  }

  place(scene: Scene): void {
    const now = new Set<HTMLElement>();
    placedIn(scene).forEach((placed, order) => {
      const { html, at, opacity, radius } = placed;
      const { host } = html;
      now.add(host);
      if (host.parentElement !== this.room) this.room.append(host);
      setStyle(host, "transform", `matrix(${[at.a, at.b, at.c, at.d, at.e, at.f].map((part) => Number(part.toFixed(5))).join(", ")})`);
      setStyle(host, "z-index", String(order + 1));
      setStyle(host, "opacity", opacity < hiddenBelow ? "0" : String(Number(opacity.toFixed(3))));
      setStyle(host, "filter", html.blur > 0.05 ? `blur(${html.blur.toFixed(2)}px)` : "none");
      Object.assign(host.style, { borderRadius: `${radius}px`, cornerShape: radius > 0 ? cornerShapeOf(html.width, html.height, radius) : "round" });
      const clipPath = clipTo(inside.has(html) ? null : seenPart(placed), { left: 0, top: 0, width: html.width, height: html.height });
      if (host.style.clipPath !== clipPath) host.style.clipPath = clipPath;
      if (!this.shown.has(host)) this.landed(host);
    });
    for (const host of this.shown) if (!now.has(host) && host.parentElement === this.room) host.remove();
    this.shown = now;
  }

  dispose(): void {
    for (const host of this.shown) host.remove();
    this.room.remove();
  }
}
