import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";

export interface CardPerson {
  name: string | null;
  handle: string | null;
  pictureUrl: string | null;
  verified: boolean | null;
  followers: number | null;
  followsYou: boolean | null;
}

export interface LinkPreview {
  href: string;
  host: string;
  title: string | null;
  description: string | null;
  image: string | null;
}

export interface CardMedia {
  type: string;
  url: string;
  width: number | null;
  height: number | null;
}

export interface CardPost {
  id: string | null;
  text: string | null;
  url: string | null;
  isReply: boolean;
  media: CardMedia[];
}

export type TwitterLikeType = "twitterLike" | "twitterLikeMedia" | "twitterLikeGroup";

export interface TwitterLikeCard {
  type: TwitterLikeType;
  platform: "twitter";
  id: string;
  account: string;
  at: string | null;
  people: CardPerson[];
  post: CardPost;
  embed?: XPost | null;
}

export type ChatSent = "text" | "post" | "picture" | "video" | "gif" | "voiceNote" | "file";

export interface ChatMessageCard {
  type: "chatMessage";
  platform: Platform;
  id: string;
  account: string;
  chatKind: "group" | "dm" | "channel";
  at: string | null;
  sender: { name: string; pictureUrl: string | null; isYou: boolean };
  where: string | null;
  text: string;
  sent: ChatSent;
  postId: string | null;
  thumbnailUrl: string | null;
}

export interface PersonContextCard {
  type: "personContext";
  platform: Platform;
  id: string;
  at: string | null;
  person: { name: string; handle: string | null; pictureUrl: string | null; waitingOnYou: boolean };
  ownerPictureUrl: string | null;
  how: string | null;
  facts: { label: string; value: string; by: "owner" | "them" }[];
  said: { text: string; at: string | null } | null;
  rooms: PersonRoom[];
}

export interface PersonRoom {
  name: string;
  server: string | null;
  serverIconUrl: string | null;
  others: number;
  members: { name: string; pictureUrl: string | null }[];
}

export type MapCard = TwitterLikeCard | ChatMessageCard | PersonContextCard;

export interface CardsAnswer {
  cards: MapCard[];
  source: string;
}

export interface XPostAuthor {
  name: string | null;
  handle: string | null;
  pictureUrl: string | null;
  verified: boolean | null;
}

export interface XPost {
  id: string;
  text: string;
  at: string | null;
  likes: number | null;
  replies: number | null;
  author: XPostAuthor;
  media: CardMedia[];
  quoted: XPost | null;
}
