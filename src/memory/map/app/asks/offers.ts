import { contentWords } from "../../../../media/content/words.ts";
import { roomTitle, roomWords } from "../cards/sentTypes.ts";
import { PLATFORM_BRANDS } from "../platformBrands.ts";
import { plainWords } from "../words/plain.ts";
import type { MapCard } from "../cards/types.ts";
import type { NotificationScreen } from "../screens/types.ts";
import type { LogNotification } from "../../../../inbox/notifications/types.ts";
import type { AskOffer } from "./types.ts";

const cardLineMost = 160;
const said = (text: string | null | undefined): string => plainWords(text ?? "").replace(/\s+/g, " ").trim();
const joined = (parts: readonly (string | null | undefined | false)[], by = "\n"): string => parts.filter(Boolean).join(by);
const brandLabel = (platform: string): string => PLATFORM_BRANDS.find((one) => one.platform === platform)?.label ?? platform;
const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;

export function offerOf(card: MapCard): AskOffer {
  const { platform } = card;
  switch (card.type) {
    case "personContext": {
      const { name, handle, waitingOnYou } = card.person;
      return {
        about: { card: `person:${card.id}`, title: name, platform, person: card.id, chatId: null, text: joined([handle && `@${handle}`, card.how, card.said && `They said: ${said(contentWords(card.said))}`, ...card.facts.map((fact) => `${fact.label}: ${said(fact.value)}`)]) },
        buttons: [waitingOnYou ? { label: "Draft a reply", words: `Draft my reply to ${name}` } : { label: "Draft a message", words: `Draft a message from me to ${name}` }],
        placeholder: `Ask about ${firstName(name)}`,
        replyIn: null,
      };
    }
    case "talk":
      return {
        about: { card: card.id, title: card.title, platform, person: null, chatId: card.chatId, text: joined([card.server ? `Server: ${card.server.name}` : card.room && roomWords(card.room), ...card.lines.map((line) => `${line.who}: ${said(contentWords(line)) || "sent something"}`)]) },
        buttons: [{ label: "Draft a reply", words: `Draft my reply ${card.room ? "in" : "to"} ${card.title}` }],
        placeholder: "Ask, or say what to reply",
        replyIn: card.chatId,
      };
    case "chatMessage":
      return {
        about: { card: `chat:${card.chatId ?? card.id}`, title: joined([card.server?.name, card.room?.name ?? card.where ?? card.sender.name], " · "), platform, person: null, chatId: card.chatId, text: `${card.sender.isYou ? "You" : card.sender.name}: ${said(contentWords(card)) || "sent something"}` },
        buttons: [card.sender.isYou ? { label: "Draft a follow up", words: "Draft my follow up in this chat" } : { label: "Draft a reply", words: `Draft my reply to ${card.sender.name}` }],
        placeholder: "Ask, or say what to reply",
        replyIn: card.sender.isYou ? null : card.chatId,
      };
    case "rows":
      return {
        about: { card: card.id, title: card.title, platform, person: null, chatId: null, text: joined(card.rows.map((row) => joined([`${row.label} (${brandLabel(row.platform)})`, said(row.text)], ": "))) },
        buttons: card.look === "people" && card.rows.length > 1 ? [{ label: "Who first?", words: "Who here should I talk to first, and why?" }] : [],
        placeholder: card.look === "people" ? "Ask about these people" : "Ask about this",
        replyIn: null,
      };
    default: {
      const names = card.people.map((one) => one.name ?? one.handle ?? "Someone");
      const handle = card.people[0]?.handle;
      return {
        about: { card: `like:${card.id}`, title: `${names.slice(0, 3).join(", ")} liked your post`, platform, person: handle ? `${platform}:${handle}` : null, chatId: null, text: joined([...card.people.map((one) => joined([one.name, one.handle && `@${one.handle}`, one.followers !== null && `${one.followers.toLocaleString("en")} followers`], " · ")), card.post.text && `Your post: ${said(card.post.text)}`]) },
        buttons: [{ label: "Draft a DM", words: `Draft a first DM from me to ${names[0] ?? "them"}` }],
        placeholder: names.length > 1 ? "Ask about these people" : `Ask about ${firstName(names[0] ?? "them")}`,
        replyIn: null,
      };
    }
  }
}

export function noticeOffer(screen: NotificationScreen, one: LogNotification): AskOffer {
  const person = one.people[0];
  const name = person?.name ?? person?.handle ?? one.place?.name ?? "Someone";
  const greets = one.action === "follow" || one.action === "like" || one.action === "repost";
  return {
    about: {
      card: `notice:${one.id}`,
      title: `${name}: ${screen.kind.label}`,
      platform: one.platform,
      person: person ? `${one.platform}:${person.handle?.replace(/^@/, "") ?? person.userId}` : null,
      chatId: one.place?.chatId ?? null,
      text: joined([one.place && `In: ${screen.room ? `${roomTitle(screen.room)} (${roomWords(screen.room)})` : (one.place.name ?? "a chat")}`, one.said?.text && `They said: ${said(one.said.text)}`, one.target?.text && `About yours: ${said(one.target.text)}`, ...screen.turns.map((turn) => `${turn.who}: ${said(contentWords(turn)) || "sent something"}`)]),
    },
    buttons: [greets ? { label: "Draft a DM", words: `Draft a first DM from me to ${name}` } : { label: "Draft a reply", words: `Draft my reply to ${name}` }],
    placeholder: "Ask, or say what to reply",
    replyIn: greets ? null : (one.place?.chatId ?? null),
  };
}

export function seenLine({ about }: AskOffer): string {
  const line = `${about.title}${about.platform ? ` (${brandLabel(about.platform)})` : ""}: ${about.text.replace(/\s+/g, " ")}`;
  return line.length > cardLineMost ? `${line.slice(0, cardLineMost).replace(/[\ud800-\udbff]$/, "")}…` : line;
}
