import { markOf } from "../../../../memory/map/app/elements/mark.ts";
import { mountGrowth, rectOf } from "./growth.ts";
import { CONDENSED_MOST_LINES, CONDENSED_RADIUS } from "./types.ts";
import { peoplePath } from "./people.ts";
import type { CondensedBadge, CondensedFace, CondensedMoves, CondensedWords, Growth, GrowthRect } from "./types.ts";

export interface Condensed {
  element: HTMLElement;
  say: (words: CondensedWords) => void;
  wait: (title: string, said: string, face?: CondensedFace | null) => void;
  fail: (said: string, again?: (() => void) | null) => void;
  open: () => void;
  fold: (atOnce?: boolean) => void;
  folding: () => boolean;
  growth: Growth;
  leave: () => void;
  small: () => boolean;
  ready: () => boolean;
  waiting: () => boolean;
}

const lettersMost = 220;
const flowRadius = 18;
const quietWaitMs = 1500;
const swapMs = 200;
const pictureMs = 220;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const openIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/></svg>`;
const peopleIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${peoplePath}"/></svg>`;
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

export function mountCondensed({ layout, opened, folded, front, leaves, near, closer = true }: CondensedMoves): Condensed {
  const page = document.documentElement;
  const element = document.querySelector<HTMLElement>(".condensed")!;
  const card = element.querySelector<HTMLButtonElement>(".condensedCard")!;
  const mark = element.querySelector<HTMLTemplateElement>(".condensedMark")!;
  let press: (() => void) | null = null;
  let drawn: { face: string; words: string; state: string } | null = null;
  let quiet = 0;
  const growth = mountGrowth(card, CONDENSED_RADIUS);

  const markFace = (): CondensedFace => ({ square: true });

  function badgeOf(badge: CondensedBadge): HTMLElement {
    const corner = piece("condensedBadge");
    corner.style.background = badge.background;
    corner.append(iconOf(badge));
    return corner;
  }

  function faceOf({ letter, tint, picture, load, square, app, badge, faces }: CondensedFace): HTMLElement {
    const face = piece("condensedFace");
    if (faces?.length) {
      face.dataset.faces = String(faces.length);
      for (const one of faces) face.append(faceOf(one).querySelector(".condensedPicture")!);
      if (badge) face.append(badgeOf(badge));
      return face;
    }
    const holder = piece("condensedPicture", letter && !app ? letter : undefined);
    if (square || app) holder.dataset.square = "";
    if (tint && letter && !app) {
      holder.style.background = tint;
      holder.style.color = "#fff";
    }
    if (app) {
      holder.dataset.app = "";
      holder.style.background = app.background;
      holder.append(iconOf(app));
    } else if (!letter && !picture) holder.append(mark.content.cloneNode(true));
    if (picture) {
      const image = Object.assign(document.createElement("img"), { alt: "" });
      image.className = "condensedArriving";
      holder.dataset.loading = "";
      void (load?.() ?? Promise.resolve(picture)).then((ready) => {
        if (!ready) throw new Error("noPicture");
        image.src = ready;
        holder.append(image);
        return image.decode();
      }).then(() => {
        delete holder.dataset.loading;
        image.dataset.here = "";
        window.setTimeout(() => {
          image.className = "";
          holder.replaceChildren(image);
        }, calm.matches ? 0 : pictureMs);
      }).catch(() => {
        delete holder.dataset.loading;
        image.remove();
      });
    }
    face.append(holder);
    if (badge) face.append(badgeOf(badge));
    return face;
  }

  function wordsOf({ title, where, group, age, lines, more }: CondensedWords, status = false): HTMLElement {
    const words = piece("condensedWords");
    const top = piece("condensedTop");
    top.append(piece("condensedTitle", title));
    if (age) top.append(piece("condensedAge", age));
    words.append(top);
    if (where) {
      const place = piece("condensedWhere", where);
      if (group) place.insertAdjacentHTML("afterbegin", peopleIcon);
      words.append(place);
    }
    for (const { who, text, marks = [] } of lines.slice(-CONDENSED_MOST_LINES)) {
      const line = piece("condensedLine");
      if (who) line.append(Object.assign(document.createElement("b"), { textContent: /[?!.:]$/.test(who) ? `${who} ` : `${who}: ` }));
      line.append(status ? text.trim() : clipped(text));
      if (text && marks.length) line.append(" ");
      line.append(...marks.map((one) => markOf({ ...one, words: clipped(one.words) })));
      if (status) line.setAttribute("role", "status");
      words.append(line);
    }
    if (more) words.append(piece("condensedMore", more));
    return words;
  }

  function arrives(fresh: HTMLElement): void {
    if (!calm.matches) fresh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: swapMs, easing: "cubic-bezier(0,0,.58,1)" });
  }

  function draw(words: CondensedWords, does: (() => void) | null, state: "ready" | "waiting" | "failed"): void {
    press = does;
    if (state === "waiting") card.dataset.waiting = "";
    else delete card.dataset.waiting;
    if (does) delete card.dataset.shut;
    else card.dataset.shut = "";
    window.clearTimeout(quiet);
    if (state !== "waiting") {
      delete card.dataset.quiet;
      delete card.dataset.unnamed;
    }
    const face = words.face ?? markFace();
    const { face: _shown, ...said } = words;
    const next = { face: JSON.stringify(face), words: JSON.stringify(said), state };
    const was = drawn;
    drawn = next;
    if (was && was.face === next.face && was.words === next.words && was.state === state) return;
    if (was?.face !== next.face) {
      const fresh = faceOf(face);
      card.querySelector(".condensedFace")!.replaceWith(fresh);
      if (was) arrives(fresh);
    }
    const fresh = wordsOf(words, state !== "ready");
    card.querySelector(".condensedWords")!.replaceWith(fresh);
    if (was) arrives(fresh);
    const shownOpen = card.querySelector(".condensedOpen");
    if (state !== "ready") {
      shownOpen?.remove();
      return card.removeAttribute("title");
    }
    card.title = "Open";
    if (shownOpen) return;
    const open = piece("condensedOpen");
    open.innerHTML = openIcon;
    card.append(open);
    arrives(open);
  }

  function wait(title: string, said: string, face: CondensedFace | null = null): void {
    draw({ title, lines: [{ text: said }], face }, null, "waiting");
    if (face) delete card.dataset.unnamed;
    if (card.dataset.quiet !== undefined) quiet = window.setTimeout(() => {
      delete card.dataset.quiet;
      delete card.dataset.unnamed;
    }, quietWaitMs);
  }

  const small = (): boolean => page.dataset.card === "small";

  function open(): void {
    if (!small()) return;
    delete page.dataset.folding;
    growth.lift();
    page.dataset.card = "open";
    opened();
    if (layout === "flow") void growInFlow();
  }

  const folding = (): boolean => page.dataset.folding !== undefined;

  function flowRect(): GrowthRect | null {
    const content = [...document.body.children].filter((one) => one !== element && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(one.tagName) && !one.classList.contains("condensedClose")).map((one) => one.getBoundingClientRect()).find(({ width, height }) => width > 0 && height > 0);
    if (!content) return null;
    const top = Math.max(0, content.top);
    return { left: content.left, top, width: content.width, height: Math.max(1, Math.min(content.bottom, window.innerHeight) - top), radius: flowRadius };
  }

  async function growInFlow(): Promise<void> {
    if (!growth.waiting()) return;
    page.dataset.growing = "waiting";
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    page.dataset.growing = "shown";
    await growth.into(flowRect);
    delete page.dataset.growing;
  }

  function fold(atOnce = false): void {
    if (page.dataset.card !== "open") return;
    const from = atOnce ? null : (layout === "flow" ? flowRect : front)?.() ?? null;
    growth.stop();
    delete page.dataset.growing;
    page.dataset.card = "small";
    if (!from) return folded();
    const leaving = leaves?.() ?? null;
    page.dataset.folding = leaving ? "follow" : "fade";
    const landed = growth.back(from, () => rectOf(card, CONDENSED_RADIUS), leaving?.body);
    leaving?.begin();
    void landed.then(() => {
      leaving?.done();
      if (!folding()) return;
      delete page.dataset.folding;
      folded();
    });
  }

  if (closer) {
    const close = Object.assign(document.createElement("button"), { type: "button", className: "condensedClose", title: "Back to the small card" });
    close.setAttribute("aria-label", "Back to the small card");
    close.dataset.layout = layout;
    close.innerHTML = closeIcon;
    close.addEventListener("click", () => fold());
    element.after(close);
  }
  card.addEventListener("click", () => press?.());
  for (const sign of ["pointerenter", "pointerdown", "focus"] as const) card.addEventListener(sign, () => {
    if (press === open) near?.();
  });

  return {
    element,
    say: (words) => draw(words, open, "ready"),
    wait,
    fail: (said, again = null) => draw({ title: "log", lines: [{ text: said }], more: again ? "Press to try again" : null }, again, "failed"),
    open,
    fold,
    folding,
    growth,
    leave: () => delete page.dataset.card,
    small,
    ready: () => small() && press === open,
    waiting: () => small() && card.dataset.waiting !== undefined,
  };
}
