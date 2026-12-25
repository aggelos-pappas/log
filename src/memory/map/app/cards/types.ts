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

export interface CardServer {
  name: string;
  iconUrl: string | null;
}

export type ChatSent = "text" | "post" | "picture" | "video" | "gif" | "voiceNote" | "file";

export interface ChatMessageCard {
  type: "chatMessage";
  platform: Platform;
  id: string;
  account: string;
  chatKind: "group" | "dm" | "channel";
  at: string | null;
  chatId: string | null;
  server: CardServer | null;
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
  talked: { theirs: number; ours: number; lastAt: string | null } | null;
  facts: { label: string; value: string; by: "owner" | "them" }[];
  said: { text: string; at: string | null } | null;
  rooms: PersonRoom[];
}

export interface PersonRoom {
  chatId: string;
  name: string;
  server: string | null;
  serverIconUrl: string | null;
  others: number;
  members: { name: string; pictureUrl: string | null }[];
}

export interface TalkLine {
  who: string;
  person: string | null;
  pictureUrl: string | null;
  mine: boolean;
  text: string;
  link: string | null;
  imageUrl: string | null;
  at: string | null;
}

export interface TalkCard {
  type: "talk";
  platform: Platform;
  id: string;
  chatId: string;
  at: string | null;
  title: string;
  about: string | null;
  server: CardServer | null;
  pictureUrl: string | null;
  lines: TalkLine[];
}

export interface CardRow {
  label: string;
  text: string;
  platform: Platform;
  person: string | null;
  pictureUrl: string | null;
  at: string | null;
}

export interface RowsCard {
  type: "rows";
  look: "words" | "people";
  platform: Platform;
  id: string;
  at: string | null;
  title: string;
  rows: CardRow[];
}

export type MapCard = TwitterLikeCard | ChatMessageCard | PersonContextCard | TalkCard | RowsCard;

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
