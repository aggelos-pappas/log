import { CONDENSED_MOST_LINES } from "./types.ts";
import type { CondensedBadge, CondensedFace, CondensedMoves, CondensedWords } from "./types.ts";

export interface Condensed {
  element: HTMLElement;
  say: (words: CondensedWords) => void;
  wait: (title: string, said: string) => void;
  fail: (said: string, again?: (() => void) | null) => void;
  open: () => void;
  fold: () => void;
  leave: () => void;
  small: () => boolean;
  ready: () => boolean;
  waiting: () => boolean;
}

const lettersMost = 220;
const openIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/></svg>`;
const closeIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;

function piece(className: string, text?: string): HTMLElement {
  const element = document.createElement("span");
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function iconOf({ viewBox, path }: CondensedBadge): SVGSVGElement {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", viewBox);
  icon.setAttribute("aria-hidden", "true");
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute("d", path);
  icon.append(line);
  return icon;
}

export function clipped(text: string, most = lettersMost): string {
  const plain = text.replace(/\s+/g, " ").trim();
  return plain.length > most ? `${plain.slice(0, most).replace(/[\ud800-\udbff]$/, "").trimEnd()}\u2026` : plain;
}

export function mountCondensed({ layout, opened, folded, closer = true }: CondensedMoves): Condensed {
  const page = document.documentElement;
  const element = document.querySelector<HTMLElement>(".condensed")!;
  const card = element.querySelector<HTMLButtonElement>(".condensedCard")!;
  const mark = element.querySelector<HTMLTemplateElement>(".condensedMark")!;
  let press: (() => void) | null = null;

  const markFace = (): CondensedFace => ({ square: true });

  function faceOf({ letter, picture, square, app, badge }: CondensedFace): HTMLElement {
    const face = piece("condensedFace");
    const holder = piece("condensedPicture", letter && !app ? letter : undefined);
    if (square || app) holder.dataset.square = "";
    if (app) {
      holder.dataset.app = "";
      holder.style.background = app.background;
      holder.append(iconOf(app));
    } else if (!letter && !picture) holder.append(mark.content.cloneNode(true));
    if (picture) {
      const image = Object.assign(document.createElement("img"), { alt: "" });
      image.style.display = "none";
      image.addEventListener("load", () => {
        if (image.naturalWidth < 2) return;
        holder.replaceChildren(image);
        image.style.display = "";
      });
      image.src = picture;
      holder.append(image);
    }
    face.append(holder);
    if (badge) {
      const corner = piece("condensedBadge");
      corner.style.background = badge.background;
      corner.append(iconOf(badge));
      face.append(corner);
    }
    return face;
  }

  function wordsOf({ title, where, age, lines, more }: CondensedWords, status = false): HTMLElement {
    const words = piece("condensedWords");
    const top = piece("condensedTop");
    top.append(piece("condensedTitle", title));
    if (age) top.append(piece("condensedAge", age));
    words.append(top);
    if (where) words.append(piece("condensedWhere", where));
    for (const { who, text } of lines.slice(-CONDENSED_MOST_LINES)) {
      const line = piece("condensedLine");
      if (who) line.append(Object.assign(document.createElement("b"), { textContent: /[?!.:]$/.test(who) ? `${who} ` : `${who}: ` }));
      line.append(status ? text.trim() : clipped(text));
      if (status) line.setAttribute("role", "status");
      words.append(line);
    }
    if (more) words.append(piece("condensedMore", more));
    return words;
  }

  function draw(words: CondensedWords, does: (() => void) | null, state: "ready" | "waiting" | "failed"): void {
    press = does;
    if (state === "waiting") card.dataset.waiting = "";
    else delete card.dataset.waiting;
    if (does) delete card.dataset.shut;
    else card.dataset.shut = "";
    const parts = [faceOf(words.face ?? markFace()), wordsOf(words, state !== "ready")];
    if (state === "ready") {
      const open = piece("condensedOpen");
      open.innerHTML = openIcon;
      parts.push(open);
      card.title = "Open";
    } else card.removeAttribute("title");
    card.replaceChildren(...parts);
  }

  const small = (): boolean => page.dataset.card === "small";

  function open(): void {
    if (!small()) return;
    page.dataset.card = "open";
    opened();
  }

  function fold(): void {
    if (page.dataset.card !== "open") return;
    page.dataset.card = "small";
    folded();
  }

  if (closer) {
    const close = Object.assign(document.createElement("button"), { type: "button", className: "condensedClose", title: "Back to the small card" });
    close.setAttribute("aria-label", "Back to the small card");
    close.dataset.layout = layout;
    close.innerHTML = closeIcon;
    close.addEventListener("click", fold);
    element.after(close);
  }
  card.addEventListener("click", () => press?.());

  return {
    element,
    say: (words) => draw(words, open, "ready"),
    wait: (title, said) => draw({ title, lines: [{ text: said }] }, null, "waiting"),
    fail: (said, again = null) => draw({ title: "log", lines: [{ text: said }], more: again ? "Press to try again" : null }, again, "failed"),
    open,
    fold,
    leave: () => delete page.dataset.card,
    small,
    ready: () => small() && press === open,
    waiting: () => small() && card.dataset.waiting !== undefined,
  };
}
