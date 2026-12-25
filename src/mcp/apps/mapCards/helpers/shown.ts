import { createHash } from "node:crypto";
import { getState, pruneState, putState } from "../../../../storage/state/index.ts";
import { aroundChat, chatTalk } from "../../../../memory/map/app/cards/aroundServer.ts";
import { warmEmbeds } from "../../../../memory/map/app/cards/warmServer.ts";
import type { MapStart, OpenedCard } from "../../../../memory/map/app/apiTypes.ts";
import type { MapCard } from "../../../../memory/map/app/cards/types.ts";
import { isBusy } from "../../../jobs/client.ts";
import { AROUND_START_KEEP_MS, AROUND_START_SCOPE } from "../types.ts";
import type { GivenCard } from "../types.ts";

const idOf = (value: unknown, letters = 16): string => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, letters);

function storedCard({ kit, place, stored }: GivenCard): MapCard | null {
  if (!place || !stored) return null;
  const card = (stored === "person" ? aroundChat(place).find((one) => one.type === "personContext") : null) ?? chatTalk(place);
  return card?.type === "talk" && kit.head.title && kit.head.title !== card.title ? { ...card, about: card.room ? kit.head.title.replace(/^(\d+ new) in .*$/s, "$1") : kit.head.title } : card;
}

function openedCard(given: GivenCard): OpenedCard {
  const stored = storedCard(given);
  if (stored) return { map: stored };
  const { kit, text, place } = given;
  return { kit, id: `shown:${idOf(kit)}`, text, chat: place ? `${place.platform}:${place.conversationId}` : null };
}

export function shownStart(title: string, given: readonly GivenCard[]): MapStart {
  const cards = given.map(openedCard);
  warmEmbeds(cards.flatMap((card) => ("map" in card ? [card.map] : [])));
  const only = cards.length === 1 && "map" in cards[0]! ? cards[0].map : null;
  if (only?.type === "talk") return { chatId: only.chatId };
  if (only?.type === "personContext") return { person: only.id };
  return { shown: { title: title || "log's cards", cards } };
}

const plainViews = ["chatId", "person"] as const;
const mostHeld = 50;
const held = new Map<string, MapStart>();

export function keepStart(start: MapStart): string {
  const plain = Object.keys(start).length === 1 ? plainViews.find((key) => start[key]) : undefined;
  if (plain) return `${plain}=${start[plain]}`;
  const view = idOf(start, 24);
  held.set(view, start);
  if (held.size > mostHeld) held.delete(held.keys().next().value!);
  try {
    putState(AROUND_START_SCOPE, view, { start });
    pruneState(AROUND_START_SCOPE, "", Date.now() - AROUND_START_KEEP_MS);
  } catch (error) {
    if (!isBusy(error)) throw error;
  }
  return view;
}

export function keptStart(view: string): MapStart | null {
  const plain = plainViews.find((key) => view.startsWith(`${key}=`));
  if (plain) return { [plain]: view.slice(plain.length + 1) };
  return held.get(view) ?? getState<{ start: MapStart }>(AROUND_START_SCOPE, view)?.body.start ?? null;
}
