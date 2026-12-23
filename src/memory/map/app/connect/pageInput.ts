import { part } from "./head.ts";
import type { ConnectEvent } from "./types.ts";

const mostTyped = 2048;
const mostScroll = 600;
const dragFrom = 5;
const pageKeys = new Set(["Enter", "Tab", "Backspace", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Escape", "Home", "End"]);

export interface PageInputDeps {
  card: HTMLElement;
  stage: HTMLElement;
  page: HTMLElement;
  picture: () => { width: number; height: number };
  pageSize: () => { width: number; height: number };
  live: () => boolean;
  send: (event: ConnectEvent) => void;
}

export function pageInput({ card, stage, page, picture, pageSize, live, send }: PageInputDeps): HTMLTextAreaElement {
  const keys = part("textarea", "connectKeys");
  keys.setAttribute("aria-label", "Type into the page");
  keys.setAttribute("autocapitalize", "off");
  keys.autocomplete = "off";
  keys.spellcheck = false;

  let pressed: { x: number; y: number; fromX: number; fromY: number } | null = null;
  page.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const { width, height } = picture();
    const full = pageSize();
    const scale = Math.min(page.clientWidth / Math.max(1, width), page.clientHeight / Math.max(1, height)) || 1;
    const x = (event.offsetX - (page.clientWidth - width * scale) / 2) / scale;
    const y = (event.offsetY - (page.clientHeight - height * scale) / 2) / scale;
    pressed = x < 0 || y < 0 || x >= width || y >= height ? null : { x: (x / width) * full.width, y: (y / height) * full.height, fromX: event.clientX, fromY: event.clientY };
  });
  card.addEventListener("click", (event) => {
    const at = pressed;
    pressed = null;
    if (!at || !live() || Math.hypot(event.clientX - at.fromX, event.clientY - at.fromY) >= dragFrom) return;
    keys.focus({ preventScroll: true });
    send({ type: "click", x: at.x, y: at.y });
  });
  stage.addEventListener("wheel", (event) => {
    if (!live()) return;
    event.preventDefault();
    event.stopPropagation();
    send({ type: "scroll", deltaY: Math.max(-mostScroll, Math.min(mostScroll, event.deltaY)) });
  }, { passive: false });

  keys.addEventListener("input", () => {
    const text = keys.value;
    keys.value = "";
    for (let at = 0; at < text.length; at += mostTyped) send({ type: "text", text: text.slice(at, at + mostTyped) });
  });
  keys.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey || !pageKeys.has(event.key)) return;
    event.preventDefault();
    send({ type: "key", key: event.key });
  });
  return keys;
}
