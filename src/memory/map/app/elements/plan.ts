import type { ContentPart } from "../../../../media/content/types.ts";
import type { CardSent } from "../cards/sentTypes.ts";
import type { MapCard } from "../cards/types.ts";

const linkPattern = /https?:\/\/[^\s<>()]+/gi;
const statusPattern = /^https?:\/\/(?:www\.|mobile\.|m\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/(?:i\/web|[^/\s]+)\/status\/(\d+)/i;
const mostLinks = 4;

export const linksIn = (text: string | null | undefined): string[] => [...new Set([...(text ?? "").matchAll(linkPattern)].map(([href]) => href.replace(/[.,;:!?'"\]]+$/, "")))];

export const firstLink = (text: string | null | undefined): string | null => linksIn(text)[0] ?? null;

export const statusIdOf = (href: string | null | undefined): string | null => statusPattern.exec(href ?? "")?.[1] ?? null;

const plainOf = (href: string): string => statusIdOf(href) ?? href.replace(/^https?:\/\/(?:www\.)?/i, "").replace(/[/#?]+$/, "").toLowerCase();

export interface SentPlan {
  text: string;
  links: string[];
  parts: ContentPart[];
}

const bare = (part: ContentPart): boolean => part.kind === "link" && !part.title && !part.text && !part.pictureUrl;
const escaped = (href: string): string => href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function without(text: string, href: string): string {
  const link = escaped(href);
  return text.replace(new RegExp(`(^|\\s)${link}[ \\t]*(?=\\n|$)`, "g"), "").replace(new RegExp(`^\\s*${link}\\s+`), "").trim();
}

export function planOf({ text, parts }: Pick<CardSent, "text" | "parts">): SentPlan {
  const said = linksIn(text);
  const links = said.slice(0, mostLinks);
  const drawn = new Set<string>();
  const kept: ContentPart[] = [];
  for (const part of parts) {
    const url = part.kind === "link" || part.kind === "post" ? part.url : undefined;
    if (!url || !(statusIdOf(url) || bare(part))) {
      if (url) drawn.add(plainOf(url));
      kept.push(part);
    } else if (!links.some((href) => plainOf(href) === plainOf(url))) links.push(url);
  }
  const words = said.filter((href) => links.includes(href) || drawn.has(plainOf(href))).reduce(without, text);
  return { text: words, links: links.filter((href, at) => !drawn.has(plainOf(href)) && links.findIndex((one) => plainOf(one) === plainOf(href)) === at), parts: kept };
}

export function linksOf(sent: Pick<CardSent, "text" | "parts">): string[] {
  const plan = planOf(sent);
  return [...plan.links, ...plan.parts.flatMap((part) => (part.kind === "forward" ? linksOf({ text: part.text ?? "", parts: part.parts ?? [] }) : []))];
}

export function linkedTexts(card: MapCard): string[] {
  if (card.type === "talk") return card.lines.flatMap(linksOf);
  if (card.type === "chatMessage") return linksOf(card);
  if (card.type === "personContext") return card.said ? linksOf(card.said) : [];
  return "post" in card && card.post.text ? [card.post.text] : [];
}
