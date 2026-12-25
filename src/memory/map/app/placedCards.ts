import { Container, flattenContainerGlasses, flattenGlassHtml, flattenSceneLayers, Html, type Scene } from "../../../../vendor/liquidDom/packages/core/src/scene.ts";
import { multiplyMatrices } from "../../../../vendor/liquidDom/packages/core/src/matrix.ts";
import { cornerShapeOf } from "./cornerShape.ts";

type Matrix = Parameters<typeof multiplyMatrices>[0];

interface Placed {
  html: Html;
  at: Matrix;
  opacity: number;
  radius: number;
}

const hiddenBelow = 0.004;

function placedIn(scene: Scene): Placed[] {
  const placed: Placed[] = [];
  for (const { child, transform } of flattenSceneLayers(scene)) {
    if (child instanceof Html) {
      placed.push({ html: child, at: transform, opacity: child.opacity, radius: 0 });
      continue;
    }
    if (!(child instanceof Container)) continue;
    for (const { glass, transform: inContainer } of flattenContainerGlasses(child)) {
      if (glass.width <= 0 || glass.height <= 0) continue;
      const glassAt = multiplyMatrices(transform, inContainer);
      for (const { html, transform: inGlass } of flattenGlassHtml(glass)) placed.push({ html, at: multiplyMatrices(glassAt, inGlass), opacity: html.opacity * child.opacity, radius: glass.cornerRadius });
    }
  }
  return placed.filter(({ html }) => html.width > 0 && html.height > 0);
}

export function placeOf(scene: Scene, html: unknown): { at: Matrix; opacity: number; blur: number } | null {
  const found = placedIn(scene).find((one) => one.html === html);
  return found ? { at: found.at, opacity: found.opacity, blur: found.html.blur } : null;
}

function setStyle(host: HTMLElement, name: string, value: string): void {
  if (host.style.getPropertyValue(name) !== value) host.style.setProperty(name, value);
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
    placedIn(scene).forEach(({ html, at, opacity, radius }, order) => {
      const { host } = html;
      now.add(host);
      if (host.parentElement !== this.room) this.room.append(host);
      setStyle(host, "transform", `matrix(${[at.a, at.b, at.c, at.d, at.e, at.f].map((part) => Number(part.toFixed(5))).join(", ")})`);
      setStyle(host, "z-index", String(order + 1));
      setStyle(host, "opacity", opacity < hiddenBelow ? "0" : String(Number(opacity.toFixed(3))));
      setStyle(host, "filter", html.blur > 0.05 ? `blur(${html.blur.toFixed(2)}px)` : "none");
      Object.assign(host.style, { borderRadius: `${radius}px`, cornerShape: radius > 0 ? cornerShapeOf(html.width, html.height, radius) : "round" });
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
