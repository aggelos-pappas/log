import type { ConsoleEvent, ConsoleEventPage } from "../../observability/console/index.ts";

export const EVENT_STATUSES = ["recorded", "succeeded", "failed", "unknown"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const EVENT_BY = ["you", "log", "them"] as const;
export type EventBy = (typeof EVENT_BY)[number];

export interface ConsoleEventFilter {
  kind?: string;
  status?: EventStatus;
  by?: EventBy;
  platform?: string;
  page?: number;
  pageSize?: number;
}

export type ConsoleEventList = ConsoleEventPage & {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  kinds: string[];
  platforms: string[];
};

export type { ConsoleEvent };
