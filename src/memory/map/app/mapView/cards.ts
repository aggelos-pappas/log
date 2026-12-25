import { renderChatMessage } from "../cards/chatMessage.ts";
import { sayWords } from "../words/index.ts";
import type { ChatMessageCard } from "../cards/types.ts";
import type { MapItem, MapItemDetail } from "./types.ts";

function chatCardOf(item: MapItem, text: string): ChatMessageCard {
  return {
    type: "chatMessage",
    platform: item.platform as ChatMessageCard["platform"],
    id: item.id,
    account: "",
    chatKind: "dm",
    chatId: null,
    server: null,
    at: item.at,
    sender: { name: item.person ?? item.app, pictureUrl: item.pictureUrl, isYou: false },
    where: item.about,
    text,
    sent: "text",
    postId: null,
    thumbnailUrl: null,
  };
}

const withoutLinks = (text: string): string => text.replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/g, "$1");

function part(className: string, text = ""): HTMLElement {
  return Object.assign(document.createElement("div"), { className, textContent: text });
}

export function renderMapCard(item: MapItem): HTMLElement {
  const card = renderChatMessage(chatCardOf(item, withoutLinks(item.title)));
  card.dataset.mapItem = item.id;
  return card;
}

export function renderOpened(item: MapItem, detail: MapItemDetail): HTMLElement {
  const opened = document.createElement("article");
  opened.className = "mapOpened";
  opened.dataset.mapOpened = item.id;
  opened.append(renderChatMessage(chatCardOf(item, withoutLinks(detail.body || item.title))));
  if (detail.lines.length) {
    const lines = part("mapOpenedLines");
    let speaker: string | null = null;
    for (const line of detail.lines) {
      const who = line.mine ? "You" : (line.who ?? "Someone");
      if (who !== speaker && !line.mine) lines.append(part("mapLineWho", who));
      speaker = who;
      const bubble = sayWords(part("mapLine"), withoutLinks(line.text), item.platform ?? "");
      if (line.mine) bubble.dataset.mine = "";
      lines.append(bubble);
    }
    opened.append(lines);
  }
  if (detail.place) opened.append(part("mapPlace", detail.place));
  return opened;
}
