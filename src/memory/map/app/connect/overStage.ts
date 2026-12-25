import type { Scene } from "@liquid-dom/core";
import { cardHtmlOf } from "../cards/cardHtml.ts";
import { clipTo, placeOf } from "../placedCards.ts";

interface Laid {
  card: HTMLElement;
  stage: HTMLElement;
  seen: boolean;
}

const laid = new Map<HTMLElement, Laid>();

export function layOver(element: HTMLElement, card: HTMLElement, stage: HTMLElement): void {
  if (!laid.has(element)) laid.set(element, { card, stage, seen: false });
}

function setStyle(element: HTMLElement, name: string, value: string): void {
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

export function tickOver(scene: Scene): void {
  for (const [element, one] of laid) {
    const { card, stage } = one;
    if (!card.isConnected) {
      if (one.seen) {
        element.remove();
        laid.delete(element);
      }
      continue;
    }
    one.seen = true;
    if (!element.isConnected) document.body.append(element);
    const html = document.body.dataset.mapOpen === undefined ? cardHtmlOf(card) : undefined;
    const placed = html ? placeOf(scene, html) : null;
    setStyle(element, "visibility", placed && placed.opacity > 0.004 ? "visible" : "hidden");
    if (!placed) continue;
    const { a, b, c, d, e, f } = placed.at;
    setStyle(element, "width", `${stage.offsetWidth}px`);
    setStyle(element, "height", `${stage.offsetHeight}px`);
    setStyle(element, "transform", `matrix(${[a, b, c, d, e, f].map((share) => Number(share.toFixed(5))).join(", ")}) translate(${stage.offsetLeft}px, ${stage.offsetTop}px)`);
    const clipPath = clipTo(placed.seen, { left: stage.offsetLeft, top: stage.offsetTop, width: stage.offsetWidth, height: stage.offsetHeight });
    if (element.style.clipPath !== clipPath) element.style.clipPath = clipPath;
    setStyle(element, "opacity", String(Number(placed.opacity.toFixed(3))));
    setStyle(element, "filter", placed.blur > 0.05 ? `blur(${placed.blur.toFixed(2)}px)` : "none");
  }
}
