import { notificationsOf } from "../../../../inbox/notifications/index.ts";
import { PLATFORMS } from "../../../../cli/runner/helpers/platforms.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { screenOf } from "../screens/screensServer.ts";
import type { NotificationScreen } from "../screens/types.ts";

const lookedAt = 30;
const mostLanded = 3;
let read: { mark: string; since: string; screens: NotificationScreen[] } | null = null;

export interface Landed {
  now: string;
  screens: NotificationScreen[];
}

function storeMark(): string {
  const row = openDatabase(defaultDbPath()).prepare("SELECT (SELECT coalesce(max(seq), 0) FROM events) AS events, (SELECT coalesce(max(seq), 0) FROM messages) AS messages").get() as { events: number; messages: number };
  return `${row.events}:${row.messages}`;
}

export function landedSince(since: string | null): Landed {
  const now = new Date().toISOString();
  if (!since || Number.isNaN(Date.parse(since))) return { now, screens: [] };
  const mark = storeMark();
  if (read?.mark === mark && read.since === since) return { now, screens: read.screens };
  const handle = openDatabase(defaultDbPath());
  const landed = PLATFORMS.flatMap((platform) => notificationsOf(handle, { platform, limit: lookedAt }))
    .filter((one) => (one.at ?? "") > since && (one.action !== "message" || one.place?.kind === "dm"))
    .sort((left, right) => (left.at ?? "").localeCompare(right.at ?? ""))
    .slice(-mostLanded);
  read = { mark, since, screens: landed.map(screenOf) };
  return { now, screens: read.screens };
}
