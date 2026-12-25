import { api } from "../api.ts";
import { attachAsk, asksCss, gatherAsks, itemWords, kitOffer, offerOf, platformOf } from "../asks/index.ts";
import type { ContentPart } from "../../../../media/content/types.ts";
import type { OpenedCard } from "../apiTypes.ts";
import type { KitCard } from "../../../../mcp/apps/kitCards/types.ts";
import type { MapCard } from "./types.ts";
import { renderTwitterLike, twitterLikeCss } from "./twitterLike.ts";
import { chatMessageCss, renderChatMessage } from "./chatMessage.ts";
import { personContextCss, renderPersonContext } from "./personContext.ts";
import { gatherLinks } from "../elements/gather.ts";
import { elementsCss } from "../elements/index.ts";
import { linkedTexts } from "../elements/plan.ts";
import { renderRows, renderTalk, talkCss } from "./talk.ts";
import { aroundPath } from "../start.ts";
import { opensCss, type Opening } from "./opens.ts";
import { gatherNames, wordsCss } from "../words/index.ts";
import type { SpokenText } from "../words/types.ts";
import { groupFaceCss } from "./groupFace.ts";
import { miniProfileCss } from "./miniProfile.ts";
import { floatPanelCss } from "./floatPanel.ts";
import { glassCss } from "../../../../mcp/apps/widgetKit/glass.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";

export const cardsCss = `.cardGrid{position:fixed;inset:0;display:flex;flex-wrap:wrap;align-content:safe center;align-items:flex-start;justify-content:center;gap:40px;padding:48px;box-sizing:border-box;pointer-events:none;overflow-y:auto}
.cardGrid[hidden]{display:none}
.cardEmpty{color:var(--ink);font-size:15px;font-weight:500;text-align:center}
${twitterLikeCss}
${chatMessageCss}
${personContextCss}
${talkCss}
${wordsCss}
${opensCss}
${asksCss}
${elementsCss}
${groupFaceCss}
${miniProfileCss}
${floatPanelCss}
${glassCss({ avatar: ".likePicture, .xPostPicture, .chatPicture, .chatBadge, .personSpeakerPicture, .personRoomIcon, .chatServerIcon, .personRoomFace, .miniPicture, .miniBadge", dark: [`html[data-kit-theme="dark"] body`] })}`;

async function fetchCards(url: string): Promise<MapCard[]> {
  return (await api<{ cards: MapCard[] }>(url)).cards;
}

const groupChats = (platform: Platform) => fetchCards(`/api/cards/chats?platform=${platform}&limit=24`);
const peopleOn = (platform: Platform) => fetchCards(`/api/cards/people?platform=${platform}&limit=12`);

const extraLoaders: Partial<Record<Platform, () => Promise<MapCard[]>>> = {
  twitter: () => fetchCards("/api/cards/twitter?limit=24"),
};

const forwardedIn = (parts: readonly ContentPart[]): string[] => parts.flatMap((part) => (part.kind === "forward" && part.text ? [part.text] : []));

function saidIn(card: MapCard): SpokenText[] {
  const { platform } = card;
  switch (card.type) {
    case "chatMessage":
      return [card.text, ...forwardedIn(card.parts)].map((text) => ({ platform, text }));
    case "personContext":
      return [card.said?.text, ...card.facts.map((fact) => fact.value)].map((text) => ({ platform, text }));
    case "talk":
      return card.lines.flatMap(({ text, parts }) => [text, ...forwardedIn(parts)]).map((text) => ({ platform, text }));
    case "rows":
      return card.rows.map((row) => ({ platform: row.platform, text: row.text }));
    default:
      return [];
  }
}

const talkWaitMs = 250;

async function gatherFor(cards: readonly MapCard[]): Promise<void> {
  const talks = cards.filter(({ type }) => type === "talk");
  const others = cards.filter(({ type }) => type !== "talk");
  await Promise.all([gatherLinks({ texts: talks.flatMap(linkedTexts), most: talkWaitMs }), gatherLinks({ texts: others.flatMap(linkedTexts) }), gatherNames(cards.flatMap(saidIn)), gatherAsks(cards.map(offerOf))]);
}

function saidOnKit(card: KitCard): SpokenText[] {
  const platform = platformOf(card);
  const said = card.parts.flatMap((one) => {
    if (one.kind === "text") return [one.markdown];
    if (one.kind === "note" || one.kind === "quote") return [one.text];
    return one.kind === "rows" ? one.rows.map((row) => row.detail) : [];
  });
  return [card.head.title, ...itemWords(card.item), ...said].flatMap((text) => (text ? [{ platform, text }] : []));
}

export async function gatherShown(cards: readonly OpenedCard[]): Promise<void> {
  const kits = cards.flatMap((card) => ("kit" in card ? [card] : []));
  await Promise.all([gatherFor(cards.flatMap((card) => ("map" in card ? [card.map] : []))), gatherNames(kits.flatMap(({ kit }) => saidOnKit(kit))), gatherAsks(kits.map(kitOffer))]).catch(() => undefined);
}

export interface AroundCards {
  cards: MapCard[];
  later: Promise<MapCard[]> | null;
}

const relationOf = (person: string) => fetchCards(`/api/cards/relation?person=${encodeURIComponent(person)}`);

export function warmAround({ person }: Opening): void {
  if (person) void relationOf(person).catch(() => undefined);
}

async function relatedLater(person: string): Promise<MapCard[]> {
  const cards = await relationOf(person);
  await gatherFor(cards);
  return cards;
}

export async function loadAround(opening: Opening): Promise<AroundCards> {
  const { cards, more } = await api<{ cards: MapCard[]; more: boolean }>(aroundPath(opening));
  await gatherFor(cards);
  return { cards, later: more && opening.person ? relatedLater(opening.person) : null };
}

export async function loadCards(platform: Platform): Promise<MapCard[]> {
  const lists = await Promise.all([groupChats(platform), peopleOn(platform), extraLoaders[platform]?.() ?? Promise.resolve([])]);
  const cards = lists.flat();
  await gatherFor(cards);
  return cards.sort((left, right) => (right.at ?? "").localeCompare(left.at ?? ""));
}

export const renderCard = (card: MapCard): HTMLElement => attachAsk(drawCard(card), offerOf(card));

function drawCard(card: MapCard): HTMLElement {
  switch (card.type) {
    case "twitterLike":
    case "twitterLikeMedia":
    case "twitterLikeGroup":
      return renderTwitterLike(card);
    case "chatMessage":
      return renderChatMessage(card);
    case "personContext":
      return renderPersonContext(card);
    case "talk":
      return renderTalk(card);
    case "rows":
      return renderRows(card);
  }
}
