import type { MapCard } from "./types.ts";

const linkPattern = /https?:\/\/[^\s<>()]+/i;
const statusPattern = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^/\s]+\/status\/(\d+)/i;

export function firstLink(text: string | null | undefined): string | null {
  const match = (text ?? "").match(linkPattern);
  return match ? match[0].replace(/[.,;:!?]+$/, "") : null;
}

export const statusIdOf = (href: string | null | undefined): string | null => statusPattern.exec(href ?? "")?.[1] ?? null;

export function linkedTexts(card: MapCard): string[] {
  if (card.type === "talk") return card.lines.flatMap(({ link }) => (link ? [link] : []));
  if (card.type === "chatMessage") return card.sent === "text" && !card.postId ? [card.text] : [];
  return "post" in card && card.post.text ? [card.post.text] : [];
}
