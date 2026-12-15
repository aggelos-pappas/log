import { centerOf, holdPart, releasePart, shapeOf } from "./reveal.ts";

export interface InsideReveal {
  start: () => void;
  stop: () => void;
}

type PartKind = "picture" | "badge" | "words" | "media";

interface Step {
  kind: PartKind;
  element: HTMLElement;
  run: () => number;
  release: () => void;
}

const pictureSelector = ".appLogo, .chatPicture, .likePicture, .xPostPicture";
const badgeSelector = ".chatBadge, .appBadge";
const wordsSelector = ".appName, .chatName, .chatAge, .chatWhere, .chatText, .likeLine, .likePost, .xPostName, .xPostHandle, .xPostText, .xPostFoot";
const mediaSelector = ".chatThumb, .likeMedia, .xPostMedia, .xCarouselTrack .xPostMedium, .xPost .xPost";
const partSelector = [pictureSelector, badgeSelector, wordsSelector, mediaSelector].join(", ");

const pictureGapMs = 110;
const mediaGapMs = 140;
const firstWordGapMs = 85;
const wordGapShrink = 0.8;
const smallestWordGapMs = 14;
const wordFadeMs = 450;
const wordRiseMs = 600;
const wordRiseEm = 0.5;
const wordBlurPx = 4;
const wordOvershoot = 1.6;

export const insideCss = `[data-words-held] .revealWord{opacity:0}
[data-words-revealing] .revealWord{display:inline-block}`;

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeOutBack(t: number): number {
  const lift = wordOvershoot + 1;
  return 1 + lift * Math.pow(t - 1, 3) + wordOvershoot * Math.pow(t - 1, 2);
}

function paintWord(word: HTMLElement, elapsed: number): boolean {
  const fade = Math.max(0, Math.min(1, elapsed / wordFadeMs));
  const rise = Math.max(0, Math.min(1, elapsed / wordRiseMs));
  if (rise >= 1) {
    word.style.opacity = "";
    word.style.transform = "";
    word.style.filter = "";
    return true;
  }
  word.style.opacity = String(easeOut(fade));
  word.style.transform = `translateY(${(1 - easeOutBack(rise)) * wordRiseEm}em)`;
  word.style.filter = fade >= 1 ? "" : `blur(${(1 - easeOut(fade)) * wordBlurPx}px)`;
  return false;
}

function kindOf(element: HTMLElement): PartKind {
  if (element.matches(badgeSelector)) return "badge";
  if (element.matches(pictureSelector)) return "picture";
  if (element.matches(wordsSelector)) return "words";
  return "media";
}

function shown(element: HTMLElement, card: HTMLElement): boolean {
  if (!element.offsetWidth && !element.offsetHeight) return false;
  const blocked = element.closest("[hidden], [data-state='loading'], [data-state='failed']");
  return !blocked || !card.contains(blocked);
}

function splitWords(block: HTMLElement): Element[] {
  if (block.dataset.wordsSplit !== undefined) return [...block.querySelectorAll(".revealWord")];
  block.dataset.wordsSplit = "";
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const pieces = (child.textContent ?? "").split(/(\s+)/);
        if (pieces.length === 1 && !pieces[0]) continue;
        const fragment = document.createDocumentFragment();
        for (const piece of pieces) {
          if (!piece) continue;
          if (/^\s+$/.test(piece)) fragment.append(document.createTextNode(piece));
          else fragment.append(Object.assign(document.createElement("span"), { className: "revealWord", textContent: piece }));
        }
        child.replaceWith(fragment);
      } else if (child instanceof SVGElement) {
        child.classList.add("revealWord");
      } else if (child instanceof HTMLElement) {
        walk(child);
      }
    }
  };
  walk(block);
  return [...block.querySelectorAll(".revealWord")];
}

function wordStep(block: HTMLElement): Step {
  const words = splitWords(block);
  block.dataset.wordsHeld = "";
  block.dataset.wordsRevealing = "";
  let frame = 0;
  const clear = () => {
    cancelAnimationFrame(frame);
    for (const word of words as HTMLElement[]) paintWord(word, wordRiseMs);
    delete block.dataset.wordsHeld;
    delete block.dataset.wordsRevealing;
  };
  return {
    kind: "words",
    element: block,
    run: () => {
      const delays: number[] = [];
      let delay = 0;
      let gap = firstWordGapMs;
      for (const word of words as HTMLElement[]) {
        delays.push(delay);
        paintWord(word, 0);
        delay += gap;
        gap = Math.max(smallestWordGapMs, gap * wordGapShrink);
      }
      delete block.dataset.wordsHeld;
      const startedAt = performance.now();
      const step = (now: number) => {
        let done = true;
        (words as HTMLElement[]).forEach((word, index) => {
          if (!paintWord(word, now - startedAt - delays[index])) done = false;
        });
        if (done) clear();
        else frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
      return Math.max(pictureGapMs, delay * 0.6);
    },
    release: clear,
  };
}

export function holdInside(card: HTMLElement): InsideReveal {
  const known = new WeakSet<Element>();
  const queued: Step[] = [];
  const steps: Step[] = [];
  let timer = 0;
  let busy = false;
  let started = false;
  let stopped = false;

  const visualStep = (element: HTMLElement, kind: PartKind): Step => {
    element.style.opacity = "0";
    const step: Step = {
      kind,
      element,
      run: () => {
        const part = holdPart(element, centerOf(element), shapeOf(element));
        part.play();
        return kind === "media" ? mediaGapMs : pictureGapMs;
      },
      release: () => releasePart(element),
    };
    return step;
  };

  const pump = () => {
    if (busy || stopped || !started) return;
    const step = queued.shift();
    if (!step) return;
    busy = true;
    timer = window.setTimeout(() => {
      busy = false;
      pump();
    }, step.run());
  };

  const discover = () => {
    if (stopped) return;
    for (const element of card.querySelectorAll<HTMLElement>(partSelector)) {
      if (known.has(element) || !shown(element, card)) continue;
      known.add(element);
      const kind = kindOf(element);
      const step = kind === "words" ? wordStep(element) : visualStep(element, kind);
      steps.push(step);
      queued.push(step);
    }
    queued.sort((left, right) => (left.element.compareDocumentPosition(right.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    pump();
  };

  const observer = new MutationObserver(discover);
  observer.observe(card, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "data-state"] });
  discover();

  return {
    start: () => {
      if (started || stopped) return;
      started = true;
      pump();
    },
    stop: () => {
      stopped = true;
      observer.disconnect();
      window.clearTimeout(timer);
      for (const step of steps) step.release();
    },
  };
}
