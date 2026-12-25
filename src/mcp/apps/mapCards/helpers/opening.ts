import { PLATFORM_LABELS, PLATFORMS } from "../../../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { db } from "../../../../inbox/store/index.ts";
import { personThreadOf } from "../../../../memory/map/index.ts";
import { aroundChat, aroundPerson } from "../../../../memory/map/app/cards/aroundServer.ts";
import { isConnected, platformOfAccount } from "../../../../memory/map/app/connect/connectServer.ts";
import { warmEmbeds } from "../../../../memory/map/app/cards/warmServer.ts";
import { noticeOffer, offerOf } from "../../../../memory/map/app/asks/offers.ts";
import { notificationScreens } from "../../../../memory/map/app/screens/screensServer.ts";
import { codesIn } from "../../../../memory/map/app/words/codes.ts";
import { known } from "../../../../memory/map/app/words/plain.ts";
import { namesFor } from "../../../../memory/map/app/words/wordsServer.ts";
import type { AskOffer } from "../../../../memory/map/app/asks/types.ts";
import type { MapCard } from "../../../../memory/map/app/cards/types.ts";
import type { MapStart } from "../../../../memory/map/app/apiTypes.ts";
import { cardFor } from "../../../../people/index.ts";
import type { AroundAsk } from "../types.ts";

export interface AroundOpening {
  title: string;
  start: MapStart;
  offers: AskOffer[];
  said?: string;
}

const isPlatform = (name: string | undefined): name is Platform => (PLATFORMS as readonly string[]).includes(name ?? "");

function knowNames(platform: string, said: unknown): void {
  const codes = codesIn(JSON.stringify(said)).filter((code) => !known.has(code.id));
  if (codes.length) for (const [id, name] of Object.entries(namesFor(platform, codes))) known.set(id, name);
}

const openingOn = (start: MapStart, cards: readonly MapCard[]): AroundOpening | null => {
  for (const card of cards) knowNames(card.platform, card);
  warmEmbeds(cards);
  const offers = cards.map(offerOf);
  return offers.length ? { title: offers[0]!.about.title, start, offers } : null;
};

function chatOpening(chat: string): AroundOpening | null {
  const at = chat.indexOf(":");
  const named = isPlatform(chat.slice(0, Math.max(0, at))) ? aroundChat({ platform: chat.slice(0, at), conversationId: chat.slice(at + 1) }) : [];
  const cards = named.length ? named : aroundChat({ chatId: chat });
  const talk = cards[0];
  return talk?.type === "talk" ? openingOn({ chatId: talk.chatId }, cards) : null;
}

function personOpening(who: string, platform: Platform | null): AroundOpening | null {
  const split = who.indexOf(":");
  const prefix = who.slice(0, Math.max(0, split));
  const spec = platform && !isPlatform(prefix) ? `${platform}:${who.replace(/^@/, "")}` : who;
  const found = cardFor(db(), spec);
  if (found.ok) {
    const newest = [...found.card.perPlatform].sort((left, right) => (right.lastAtMs ?? 0) - (left.lastAtMs ?? 0))[0]?.platform;
    const wanted = platform ?? (isPlatform(prefix) ? prefix : newest);
    const identity = found.card.identities.find((one) => one.platform === wanted) ?? found.card.identities[0];
    if (identity) return openingOn({ person: `${identity.platform}:${identity.userId}` }, aroundPerson(identity.platform as Platform, identity.userId));
  }
  const thread = personThreadOf(db(), { person: who, platform });
  if (!thread || !isPlatform(thread.platform)) return null;
  const other = thread.group ? null : aroundChat({ platform: thread.platform, conversationId: thread.conversationId }).find((card) => card.type === "personContext");
  return other ? openingOn({ person: other.id }, aroundPerson(thread.platform, other.id.slice(thread.platform.length + 1))) : chatOpening(`${thread.platform}:${thread.conversationId}`);
}

function noticeOpening(platform: Platform, kind: string | undefined): AroundOpening | null {
  const screens = notificationScreens(platform);
  const at = Math.max(0, screens.findIndex((screen) => (kind ? screen.kind.action === kind : Boolean(screen.example))));
  const screen = screens[at];
  if (!screen) return null;
  knowNames(platform, screen);
  return { title: `${platform} notifications: ${screen.kind.label}`, start: { screen: `${platform}/${screen.kind.action ?? at}` }, offers: screen.example ? [noticeOffer(screen, screen.example)] : [] };
}

function connectOpening(platform: Platform, account: string | undefined): AroundOpening {
  const label = PLATFORM_LABELS[platform];
  return { title: `Sign in to ${label}`, start: { connect: { platform, account: account ?? null } }, offers: [], said: `The card to sign in to ${label} is in the chat, for the owner: they press Sign in, and ${label}'s own page opens inside it to click and type in. log saves the sign-in and checks it by itself. Never ask for, type or repeat a password or a code.` };
}

export function openingFor({ person, platform, chat, notification, map, connect, account }: AroundAsk): AroundOpening | null {
  if (connect || (account && !platform && !person && !chat && !map)) {
    const on = isPlatform(platform) ? platform : account ? platformOfAccount(account) : null;
    return on ? connectOpening(on, account) : null;
  }
  if (chat) return chatOpening(chat);
  if (person) return personOpening(person, isPlatform(platform) ? platform : null);
  if (isPlatform(platform)) return isConnected(platform) ? noticeOpening(platform, notification) : connectOpening(platform, account);
  return map ? { title: "The map of everything log remembers", start: { map: true }, offers: [] } : { title: "The list of apps", start: {}, offers: [] };
}
