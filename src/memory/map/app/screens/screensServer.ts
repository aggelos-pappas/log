import { NOTIFICATION_KINDS, notificationsOf } from "../../../../inbox/notifications/index.ts";
import type { LogNotification, NotificationAction } from "../../../../inbox/notifications/index.ts";
import { PLATFORMS, type Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { personContextFor } from "../cards/personServer.ts";
import { spokenWords } from "../words/spoken.ts";
import type { NotificationScreen, ScreenContext, ScreenTurn } from "./types.ts";

const everything = 1e9;
const looked = 40;
const shownTurns = 3;
const keepMs = 60_000;
const held = new Map<string, { at: number; screens: NotificationScreen[] }>();

function richness(one: LogNotification): number {
  const person = one.people[0];
  return (person?.pictureUrl || person?.pictureHash ? 4 : 0) + (one.target?.text ? 2 : 0) + ((one.said?.text?.length ?? 0) > 12 ? 2 : 0) + (one.target?.media.length || one.said?.media.length ? 1 : 0) + (person?.name ? 1 : 0);
}

type Did = Map<string, Map<NotificationAction, number>>;

const didWords: Readonly<Record<NotificationAction, [string, string]>> = {
  message: ["message", "messages"],
  reply: ["reply", "replies"],
  quote: ["quote", "quotes"],
  mention: ["mention", "mentions"],
  like: ["like", "likes"],
  reaction: ["reaction", "reactions"],
  repost: ["repost", "reposts"],
  follow: ["follow", "follows"],
  call: ["call", "calls"],
  newPost: ["new post", "new posts"],
  addedToList: ["list", "lists"],
  other: ["other", "others"],
};

function didOf(all: readonly LogNotification[]): Did {
  const did: Did = new Map();
  for (const one of all) {
    for (const person of one.people) {
      const counts = did.get(person.userId) ?? new Map<NotificationAction, number>();
      counts.set(one.action, (counts.get(one.action) ?? 0) + 1);
      did.set(person.userId, counts);
    }
  }
  return did;
}

function didText(counts: ReadonlyMap<NotificationAction, number> | undefined): string {
  return [...(counts ?? [])].sort((left, right) => right[1] - left[1]).slice(0, 4).map(([action, times]) => action === "follow" ? "follows you" : `${times.toLocaleString("en")} ${didWords[action][times === 1 ? 0 : 1]}`).join(" · ");
}

function bestOf(list: readonly LogNotification[], did: Did): LogNotification | null {
  const score = (one: LogNotification) => richness(one) + Math.min(3, did.get(one.people[0]?.userId ?? "")?.size ?? 0);
  return list.slice(0, looked).reduce<LogNotification | null>((best, one) => (!best || score(one) > score(best) ? one : best), null);
}

function contextOf(platform: Platform, one: LogNotification | null, did: Did): ScreenContext | null {
  const person = one?.people[0];
  if (!person) return null;
  try {
    const found = personContextFor(platform, person.handle ?? person.userId);
    return found && { ...found, said: found.said && { ...found.said, text: spokenWords(found.said.text, null) }, did: didText(did.get(person.userId)), person: { ...found.person, name: person.name ?? found.person.name, pictureUrl: found.person.pictureUrl ?? person.pictureUrl } };
  } catch {
    return null;
  }
}

function readable(one: LogNotification | null): LogNotification | null {
  if (!one) return null;
  const words = (part: LogNotification["said"]) => part && { ...part, text: spokenWords(part.text ?? "", part.media[0]?.type ?? null) || null };
  return { ...one, said: words(one.said), target: words(one.target) };
}

function turnsOf(one: LogNotification | null): ScreenTurn[] {
  if (one?.action !== "message" || !one.place) return [];
  const rows = openDatabase(defaultDbPath())
    .prepare(
      "SELECT m.fromOwner, m.senderUserId = (SELECT a.userId FROM accounts a WHERE a.platform = c.platform AND a.account = c.account) AS own, m.text, m.sentAt AS at, coalesce(nullif(i.displayName, ''), nullif(m.senderLabel, ''), nullif(i.handle, ''), 'Someone') AS who, p.avatarHash, (SELECT kind FROM attachments a WHERE a.messageKey = m.messageKey LIMIT 1) AS sent FROM messages m JOIN chats c ON c.chatId = m.chatId LEFT JOIN identities i ON i.platform = c.platform AND i.userId = m.senderUserId LEFT JOIN identityProfiles p ON p.platform = c.platform AND p.userId = m.senderUserId WHERE m.chatId = ? AND m.sentAtMs <= (SELECT sentAtMs FROM messages WHERE messageKey = ?) ORDER BY m.sentAtMs DESC LIMIT ?",
    )
    .all(one.place.chatId, one.id, shownTurns) as { fromOwner: number; own: number | null; text: string; at: string | null; who: string; avatarHash: string | null; sent: string | null }[];
  return rows.reverse().map((row) => ({ mine: Boolean(row.fromOwner || row.own), who: row.fromOwner || row.own ? "You" : row.who, pictureUrl: row.avatarHash ? `/api/avatar/${row.avatarHash}` : null, text: spokenWords(row.text, row.sent), at: row.at }));
}

function linkOf(platform: Platform, one: LogNotification | null): string | null {
  if (!one) return null;
  const direct = one.said?.url ?? one.target?.url;
  if (direct?.startsWith("https://")) return direct;
  if (!one.place) return platform === "twitter" && one.people[0]?.handle ? `https://x.com/${one.people[0].handle.replace(/^@/, "")}` : null;
  const chat = openDatabase(defaultDbPath()).prepare("SELECT conversationId, serverId, kind FROM chats WHERE chatId = ?").get(one.place.chatId) as { conversationId: string; serverId: string | null; kind: string } | null;
  if (!chat) return null;
  if (platform === "discord" && /^\d+$/.test(chat.conversationId)) return chat.serverId || chat.kind !== "channel" ? `https://discord.com/channels/${chat.serverId || "@me"}/${chat.conversationId}` : null;
  if (platform === "twitter") return `https://x.com/messages/${chat.conversationId.replace(":", "-")}`;
  if (platform === "instagram" && /^\d+$/.test(chat.conversationId)) return `https://www.instagram.com/direct/t/${chat.conversationId}/`;
  return null;
}

function screensOf(platform: Platform): NotificationScreen[] {
  const known = held.get(platform);
  if (known && Date.now() - known.at < keepMs) return known.screens;
  const all = notificationsOf(openDatabase(defaultDbPath()), { platform, limit: everything });
  const did = didOf(all);
  const screens = NOTIFICATION_KINDS[platform].map((kind) => {
    const found = kind.state === "stored" ? all.filter((one) => one.action === kind.action) : [];
    const example = readable(bestOf(found, did));
    return { platform, kind, count: found.length, example, context: contextOf(platform, example, did), turns: turnsOf(example), link: linkOf(platform, example) };
  });
  held.set(platform, { at: Date.now(), screens });
  return screens;
}

export function screenOf(one: LogNotification): NotificationScreen {
  const platform = one.platform as Platform;
  const example = readable(one);
  const kind = NOTIFICATION_KINDS[platform].find((each) => each.action === one.action) ?? { action: one.action, label: one.action, upstream: "", state: "stored" as const, about: "" };
  return { platform, kind, count: 1, example, context: null, turns: turnsOf(example), link: linkOf(platform, example) };
}

export function notificationScreens(platform: string): NotificationScreen[] {
  return (PLATFORMS as readonly string[]).includes(platform) ? screensOf(platform as Platform) : [];
}
