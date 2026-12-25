import type { KitCard } from "../../../mcp/apps/kitCards/types.ts";
import type { LogMapGrouping } from "../types.ts";
import type { MapCard } from "./cards/types.ts";
import type { ConnectStart } from "./connect/types.ts";

export interface KitShown {
  kit: KitCard;
  id: string;
  text: string;
  chat: string | null;
}

export type OpenedCard = { map: MapCard } | KitShown;

export interface Shown {
  title: string;
  cards: OpenedCard[];
}

export interface MapStart {
  shown?: Shown | null;
  find?: string | null;
  group?: LogMapGrouping | null;
  person?: string | null;
  chatId?: string | null;
  screen?: string | null;
  map?: boolean;
  connect?: ConnectStart | null;
  theme?: "light" | "dark";
  ground?: string;
}

export interface ApiRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

export type ApiReply = { kind: "json"; body: unknown } | { kind: "bytes"; type: string; bytes: Uint8Array } | { kind: "refused"; status: number; error: string };
