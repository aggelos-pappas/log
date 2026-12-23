import { clipped } from "./index.ts";

const piecesMost = 12;
const silent = new Set(["STYLE", "SCRIPT", "TEMPLATE", "NOSCRIPT"]);

export function excerptOf(root: Element, without: readonly (string | undefined)[] = []): string {
  const skipped = new Set(without.map((text) => text?.trim()).filter(Boolean));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const pieces: string[] = [];
  let before: Element | null = null;
  for (let node = walker.nextNode(); node && pieces.length < piecesMost; node = walker.nextNode()) {
    const text = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
    const holder = node.parentElement;
    if (!text || !holder || silent.has(holder.tagName) || skipped.has(text)) continue;
    const beside = before !== null && (before === holder || before.parentElement === holder.parentElement);
    if (beside) pieces[pieces.length - 1] += ` ${text}`;
    else pieces.push(text);
    before = holder;
  }
  return clipped(pieces.join(" \u00b7 "));
}

export function afterDrawing(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
