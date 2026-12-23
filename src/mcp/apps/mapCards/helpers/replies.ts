import { aroundPerson, chatTalk } from "../../../../memory/map/app/cards/aroundServer.ts";
import type { MapStart } from "../../../../memory/map/app/apiTypes.ts";
import type { MapCard } from "../../../../memory/map/app/cards/types.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { newestIn } from "../../../../memory/cardReplies/index.ts";
import type { ChatToAnswer } from "../../../../memory/cardReplies/types.ts";

function cardsOf({ shown, chatId, person }: MapStart): MapCard[] {
  if (shown) return shown.cards.flatMap((card) => ("map" in card ? [card.map] : []));
  if (chatId) return [chatTalk({ chatId })].filter((card) => card !== null);
  const at = person?.indexOf(":") ?? -1;
  return person && at > 0 ? aroundPerson(person.slice(0, at) as Platform, person.slice(at + 1)) : [];
}

export function chatsToAnswer(start: MapStart): ChatToAnswer[] {
  const chats = new Map<string, ChatToAnswer>();
  for (const card of cardsOf(start)) {
    const last = card.type === "talk" ? card.lines.at(-1) : null;
    if (card.type !== "talk" || !last) continue;
    const newest = newestIn(card.chatId);
    if (!newest || newest.at !== last.at) continue;
    chats.set(card.chatId, { chat: card.chatId, after: newest.mark, title: card.title, platform: card.platform, last: `${last.mine ? "The owner, not answered yet" : last.who}: ${last.text || "(a picture)"}` });
  }
  return [...chats.values()];
}
