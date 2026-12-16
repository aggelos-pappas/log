import type { CardsAnswer, MapCard } from "./types.ts";
import { renderTwitterLike, twitterLikeCss } from "./twitterLike.ts";
import { chatMessageCss, renderChatMessage } from "./chatMessage.ts";
import { personContextCss, renderPersonContext } from "./personContext.ts";
import { linkEmbedCss } from "./linkEmbed.ts";
import { miniProfileCss } from "./miniProfile.ts";
import { floatPanelCss } from "./floatPanel.ts";
import { glassCss } from "../../../../mcp/apps/widgetKit/glass.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";

export const cardsCss = `.cardGrid{position:fixed;inset:0;display:flex;flex-wrap:wrap;align-content:safe center;align-items:flex-start;justify-content:center;gap:40px;padding:48px;box-sizing:border-box;pointer-events:none;overflow-y:auto}
.cardGrid[hidden]{display:none}
.cardEmpty{color:rgba(255,255,255,.6);font-size:15px;font-weight:500;text-align:center}
${twitterLikeCss}
${chatMessageCss}
${personContextCss}
${linkEmbedCss}
${miniProfileCss}
${floatPanelCss}
${glassCss({ avatar: ".likePicture, .xPostPicture, .chatPicture, .chatBadge, .personSpeakerPicture, .personRoomIcon, .personRoomFace, .miniPicture, .miniBadge", dark: [`html[data-kit-theme="dark"] body`] })}`;

async function fetchCards(url: string): Promise<MapCard[]> {
  const answer = await fetch(url);
  const body = (await answer.json()) as CardsAnswer & { error?: string };
  if (!answer.ok) throw new Error(body.error ?? `cards failed (${answer.status})`);
  return body.cards;
}

const groupChats = (platform: Platform) => fetchCards(`/api/cards/chats?platform=${platform}&limit=24`);
const peopleOn = (platform: Platform) => fetchCards(`/api/cards/people?platform=${platform}&limit=12`);

const extraLoaders: Partial<Record<Platform, () => Promise<MapCard[]>>> = {
  twitter: () => fetchCards("/api/cards/twitter?limit=24"),
};

export async function loadCards(platform: Platform): Promise<MapCard[]> {
  const lists = await Promise.all([groupChats(platform), peopleOn(platform), extraLoaders[platform]?.() ?? Promise.resolve([])]);
  return lists.flat().sort((left, right) => (right.at ?? "").localeCompare(left.at ?? ""));
}

export function renderCard(card: MapCard): HTMLElement {
  switch (card.type) {
    case "twitterLike":
    case "twitterLikeMedia":
    case "twitterLikeGroup":
      return renderTwitterLike(card);
    case "chatMessage":
      return renderChatMessage(card);
    case "personContext":
      return renderPersonContext(card);
  }
}
