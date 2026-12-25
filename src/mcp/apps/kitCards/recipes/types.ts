import type { ConnectedContext } from "../../../../relate/graph/index.ts";
import type { ChatThreadAsk, LogMapItem, PersonThread, PersonThreadAsk } from "../../../../memory/map/index.ts";

export const KIT_RECIPE_KINDS = ["waiting", "person", "promise", "find", "notification"] as const;
export const KIT_PROMISE_SLOTS = ["promisedByOwner", "promisedByThem", "owes", "owedToOwner"] as const;
export const KIT_RECIPE_LIMITS = { from: 6, name: 120, draft: 6000, quoteLines: 3, groupLines: 4, quote: 400, rooms: 3, introducers: 5, facts: 2, promises: 6, promiseRead: 5000, finds: 6, findRead: 5000, relateMs: 6000, turns: 8, attachments: 8, attachmentBytes: 512 * 1024 } as const;

export type KitRecipeKind = (typeof KIT_RECIPE_KINDS)[number];

export interface KitRecipe {
  kind: KitRecipeKind;
  name: string;
  platform?: string;
  account?: string;
  chat?: string;
  draft?: string;
  event?: string;
  actor?: string;
  target?: string;
}

export interface KitNoticeAttachment {
  name: string;
  type?: string;
  detail?: string;
  picture?: string;
}

export interface KitNoticeTurn {
  who: string;
  text: string;
  mine: boolean;
}

export interface KitNotice {
  eventId: string;
  platform: string;
  account: string;
  kind: string;
  at: string | null;
  actor: { name: string; handle?: string; userId?: string } | null;
  target: string | null;
  post: { text?: string; url?: string } | null;
  thread: KitNoticeTurn[];
  attachments: KitNoticeAttachment[];
}

export interface KitRecipeDeps {
  thread: (ask: PersonThreadAsk) => PersonThread | null;
  chat: (ask: ChatThreadAsk) => PersonThread | null;
  promises: (most: number) => LogMapItem[];
  find: (words: string, most: number) => LogMapItem[] | Promise<LogMapItem[]>;
  relate: (prompt: string) => Promise<ConnectedContext[]>;
  room: (account: string, room: string) => KitRoomName | null;
  logo?: (thread: PersonThread) => { name: string; picture: string } | null;
  notice: (eventId: string) => KitNotice | null;
  now: () => number;
}

export interface KitRoomName {
  name: string | null;
  platform: string;
}

export interface KitRecipePlace {
  platform: string;
  conversationId: string;
  stored: "chat" | "person" | null;
}

export interface KitRecipeCards {
  places: Record<string, KitRecipePlace>;
  cards: Record<string, unknown>[];
  dropped: { path: string; why: string }[];
}
