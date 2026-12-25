import type { Condensed } from "../../widgetKit/condensed/index.ts";
import type { CondensedFace } from "../../widgetKit/condensed/types.ts";

const slowMs = 6000;
const fadeMs = 200;

const cover = document.getElementById("opening")!;
const words = document.getElementById("openingWords")!;
const again = document.getElementById("openingAgain") as HTMLButtonElement;
const openingSaid = "Opening\u2026";
let slow = 0;
let small: Condensed | null = null;
let smallTitle = "log";
let smallFace: CondensedFace | null = null;

export function waitsOn(card: Condensed, title: string, face: CondensedFace | null = null): void {
  small = card;
  smallTitle = title;
  smallFace = face;
  small.wait(smallTitle, openingSaid, smallFace);
}

export function opening(): void {
  window.clearTimeout(slow);
  cover.dataset.state = small?.growth.waiting() ? "held" : "loading";
  words.textContent = openingSaid;
  again.hidden = true;
  slow = window.setTimeout(() => {
    const said = "Still opening. log is busy right now\u2026";
    if (!small?.growth.tell(said)) words.textContent = said;
  }, slowMs);
}

export function waits(said: string | null): boolean {
  if (small?.waiting()) {
    small.wait(smallTitle, said ?? openingSaid, smallFace);
    return true;
  }
  if (small?.small()) return true;
  if (cover.dataset.state === "held") {
    window.clearTimeout(slow);
    small?.growth.tell(said ?? openingSaid);
  }
  if (cover.dataset.state === "loading") {
    window.clearTimeout(slow);
    words.textContent = said ?? openingSaid;
  }
  return cover.dataset.state !== "landed";
}

export function landed(): void {
  window.clearTimeout(slow);
  cover.dataset.state = "landed";
  window.setTimeout(() => cover.remove(), fadeMs);
}

export function failed(said: string, retry: (() => void) | null = null): void {
  window.clearTimeout(slow);
  if (small?.small()) {
    const waited = retry && (() => {
      small?.wait(smallTitle, openingSaid, smallFace);
      retry();
    });
    return small.fail(said, waited);
  }
  small?.growth.stop();
  cover.dataset.state = "failed";
  words.textContent = said;
  again.hidden = !retry;
  again.onclick = () => {
    opening();
    retry?.();
  };
}
