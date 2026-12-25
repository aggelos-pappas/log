import { NOTIFICATION_KINDS, notificationsOf } from "../../../../inbox/notifications/index.ts";
import type { LogNotification, NotificationAction } from "../../../../inbox/notifications/index.ts";
import { PLATFORMS, type Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { ownerIdOf, personContextFor, pictureOf } from "../cards/personServer.ts";
import { roomOfChat } from "../cards/roomServer.ts";
import { sentOf } from "../cards/sentServer.ts";
import type { CardSent } from "../cards/sentTypes.ts";
import { contentWords } from "../../../../media/content/words.ts";
import { livePathOfFace } from "../../../../media/livePicture/faces.ts";
import { opensOf } from "./opensServer.ts";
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
    return found && { ...found, did: didText(did.get(person.userId)), person: { ...found.person, name: person.name ?? found.person.name, pictureUrl: found.person.pictureUrl ?? person.pictureUrl } };
  } catch {
    return null;
  }
}

const sentOfPart = (one: LogNotification | null, part: LogNotification["said"]): CardSent | null => (one?.place && part?.ref ? sentOf(part.ref, part.text ?? "") : null);

function readable(one: LogNotification | null): LogNotification | null {
  if (!one) return null;
  const words = (part: LogNotification["said"]) => {
    const sent = one.platform === "gmail" ? null : sentOfPart(one, part);
    if (!part) return part;
    if (!sent) return { ...part, text: spokenWords(part.text ?? "", part.media[0]?.type ?? null) || null };
    return { ...part, text: contentWords(sent) || null, media: [] };
  };
  const people = one.people.map((person) => (person.pictureHash || person.pictureUrl ? person : { ...person, pictureUrl: livePathOfFace(one.platform, person.userId) }));
  return { ...one, people, said: words(one.said), target: words(one.target) };
}

function screenParts(platform: Platform, one: LogNotification | null) {
  const example = readable(one);
  return { example, turns: turnsOf(example), room: example?.place ? roomOfChat(example.place.chatId) : null, said: sentOfPart(one, one?.said ?? null), target: sentOfPart(one, one?.target ?? null), ...opensOf(platform, example) };
}

function turnsOf(one: LogNotification | null): ScreenTurn[] {
  if (one?.action !== "message" || !one.place) return [];
  const rows = openDatabase(defaultDbPath())
    .prepare(
      "SELECT m.messageKey, m.fromOwner, m.senderUserId = (SELECT a.userId FROM accounts a WHERE a.platform = c.platform AND a.account = c.account) AS own, m.text, m.sentAt AS at, coalesce(nullif(i.displayName, ''), nullif(m.senderLabel, ''), nullif(i.handle, ''), 'Someone') AS who, m.senderUserId, p.avatarHash FROM messages m JOIN chats c ON c.chatId = m.chatId LEFT JOIN identities i ON i.platform = c.platform AND i.userId = m.senderUserId LEFT JOIN identityProfiles p ON p.platform = c.platform AND p.userId = m.senderUserId WHERE m.chatId = ? AND m.sentAtMs <= (SELECT sentAtMs FROM messages WHERE messageKey = ?) ORDER BY m.sentAtMs DESC LIMIT ?",
    )
    .all(one.place.chatId, one.id, shownTurns) as { messageKey: string; fromOwner: number; own: number | null; text: string; at: string | null; who: string; senderUserId: string | null; avatarHash: string | null }[];
  const platform = one.platform;
  const ownerId = ownerIdOf(platform);
  const mine = ownerId ? pictureOf(platform, ownerId) : null;
  return rows.reverse().map((row) => {
    return { ...sentOf(row.messageKey, row.text), mine: Boolean(row.fromOwner || row.own), who: row.fromOwner || row.own ? "You" : row.who, pictureUrl: row.fromOwner || row.own ? mine : row.avatarHash ? `/api/avatar/${row.avatarHash}` : livePathOfFace(platform, row.senderUserId), at: row.at };
  });
}

function screensOf(platform: Platform): NotificationScreen[] {
  const known = held.get(platform);
  if (known && Date.now() - known.at < keepMs) return known.screens;
  const all = notificationsOf(openDatabase(defaultDbPath()), { platform, limit: everything });
  const did = didOf(all);
  const screens = NOTIFICATION_KINDS[platform].map((kind) => {
    const found = kind.state === "stored" ? all.filter((one) => one.action === kind.action) : [];
    const parts = screenParts(platform, bestOf(found, did));
    return { platform, kind, count: found.length, context: contextOf(platform, parts.example, did), ...parts };
  });
  held.set(platform, { at: Date.now(), screens });
  return screens;
}

export function screenOf(one: LogNotification): NotificationScreen {
  const platform = one.platform as Platform;
  const kind = NOTIFICATION_KINDS[platform].find((each) => each.action === one.action) ?? { action: one.action, label: one.action, upstream: "", state: "stored" as const, about: "" };
  return { platform, kind, count: 1, context: null, ...screenParts(platform, one) };
}

export function notificationScreens(platform: string): NotificationScreen[] {
  return (PLATFORMS as readonly string[]).includes(platform) ? screensOf(platform as Platform) : [];
}
