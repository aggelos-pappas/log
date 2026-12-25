import type { ContentPart } from "../../../../media/content/types.ts";

export interface CardSent {
  key: string | null;
  text: string;
  parts: ContentPart[];
  thin: boolean;
}

export interface CardRoom {
  kind: "group" | "channel";
  name: string;
  server: string | null;
  people: number | null;
  faces: { name: string; pictureUrl: string | null }[];
}

export const roomTitle = ({ server, name }: Pick<CardRoom, "server" | "name">): string => [server, name].filter(Boolean).join(" \u00b7 ");

export const unsent = (text: string): CardSent => ({ key: null, text, parts: [], thin: false });

export const roomWords = ({ kind, people }: Pick<CardRoom, "kind" | "people">): string => [kind === "group" ? "Group chat" : "Channel", people ? `${people.toLocaleString("en")} people` : ""].filter(Boolean).join(" \u00b7 ");
