import type { MapCard } from "./types.ts";

export interface Opening {
  person?: string;
  chat?: string;
  chatId?: string;
}

const ownClick = "a, button, input, textarea, select, .cardAsk, .xCarouselTrack, .xCarouselDots";
const warmAfterMs = 140;
const pressTravel = 5;

export const opensCss = "[data-opens]{cursor:pointer}";

export function openingOf(card: MapCard): Opening | null {
  switch (card.type) {
    case "personContext":
      return { person: card.id };
    case "chatMessage":
      return card.chatId ? { chatId: card.chatId } : null;
    case "talk":
      return { chatId: card.chatId };
    case "rows":
      return null;
    default:
      return card.people[0]?.handle ? { person: `${card.platform}:${card.people[0].handle}` } : null;
  }
}

function innerOpening(target: Element | null): Opening | null {
  const inner = target?.closest<HTMLElement>("[data-person],[data-chat],[data-chat-id]");
  if (!inner) return null;
  const { person, chat, chatId } = inner.dataset;
  return person ? { person } : chatId ? { chatId } : { chat };
}

export interface OpenDeps {
  open: (opening: Opening) => void;
  near: (opening: Opening) => void;
}

function warmOnHover(element: HTMLElement, own: Opening | null, near: OpenDeps["near"]): void {
  let warmed = "";
  let warming = 0;
  element.addEventListener("pointerover", (event) => {
    const opening = innerOpening(event.target instanceof Element ? event.target : null) ?? own;
    window.clearTimeout(warming);
    if (!opening?.person || opening.person === warmed) return;
    const { person } = opening;
    warming = window.setTimeout(() => {
      warmed = person;
      near(opening);
    }, warmAfterMs);
  });
  element.addEventListener("pointerleave", () => window.clearTimeout(warming));
}

export function opensOnClick(element: HTMLElement, whole: Opening | null, { open, near }: OpenDeps, already: string | null = null): HTMLElement {
  const own = whole && (whole.person ?? whole.chatId) !== already ? whole : null;
  if (own) element.dataset.opens = "";
  warmOnHover(element, own, near);
  let pressed: { target: Element | null; x: number; y: number } | null = null;
  element.addEventListener("pointerdown", (event) => {
    pressed = { target: event.target instanceof Element ? event.target : null, x: event.clientX, y: event.clientY };
  });
  element.addEventListener("click", (event) => {
    const target = pressed?.target ?? (event.target instanceof Element ? event.target : null);
    const moved = pressed ? Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) : 0;
    pressed = null;
    if (moved > pressTravel) return;
    const link = target?.closest<HTMLAnchorElement>("a[href]");
    if (link && !(event.target instanceof Node && link.contains(event.target))) {
      window.open(link.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (target?.closest(ownClick)) return;
    const opening = innerOpening(target) ?? own;
    if (opening && (opening.person ?? opening.chatId ?? opening.chat) !== already) open(opening);
  });
  return element;
}
