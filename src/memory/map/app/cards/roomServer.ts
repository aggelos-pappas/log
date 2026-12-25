import { positionsOf } from "../../../../inbox/store/index.ts";
import { othersIn } from "../../../../storage/platform/helpers/members.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { SIZE_SCOPE } from "../../../../telegram/inbox/live/types.ts";
import type { CardRoom } from "./sentTypes.ts";
import { personOf, serverOfChat } from "./chatServer.ts";
import { ownerIdOf, pictureOf } from "./personServer.ts";

export interface RoomRow {
  chatId: string;
  platform: string;
  account: string;
  conversationId: string;
  kind: string;
  name: string | null;
}

const mostSpeakers = 12;
const mostFaces = 3;
const threaded = new Set(["gmail"]);
const plainName = (name: string): string => name.replace(/^@/, "").trim().toLowerCase();

interface Speaker {
  id: string;
  name: string;
  marks: string[];
}

function othersOf(row: RoomRow): Speaker[] {
  const handle = openDatabase(defaultDbPath());
  const ownerId = ownerIdOf(row.platform);
  const spoke = handle.prepare("SELECT m.senderUserId AS id, i.handle FROM messages m LEFT JOIN identities i ON i.platform = m.senderPlatform AND i.userId = m.senderUserId WHERE m.chatId = ? AND m.fromOwner = 0 AND m.senderUserId != '' AND m.senderUserId NOT LIKE 'unknown:%' AND m.senderUserId NOT IN (SELECT userId FROM accounts WHERE userId IS NOT NULL) GROUP BY m.senderUserId ORDER BY max(m.sentAtMs) DESC LIMIT ?").all(row.chatId, mostSpeakers) as { id: string; handle: string | null }[];
  const joined = handle.prepare("SELECT ms.userId AS id, i.handle FROM memberships ms LEFT JOIN identities i ON i.platform = ms.platform AND i.userId = ms.userId WHERE ms.platform = ? AND ms.roomId = ? AND ms.userId NOT LIKE 'self:%' AND ms.userId NOT LIKE 'unknown:%' AND ms.userId NOT IN (SELECT userId FROM accounts WHERE userId IS NOT NULL) ORDER BY coalesce(ms.position, 1e9), ms.firstSeenAt LIMIT ?").all(row.platform, row.chatId, mostSpeakers) as { id: string; handle: string | null }[];
  const seen = new Set<string>();
  return [...spoke, ...joined].flatMap(({ id, handle: known }) => {
    const { name } = personOf(row.platform, id);
    const marks = [id, known, name].flatMap((one) => (one ? [plainName(one)] : []));
    if (id === ownerId || marks.some((one) => seen.has(one))) return [];
    for (const one of marks) seen.add(one);
    return [{ id, name: name ?? (id.startsWith("@") ? id.slice(1) : ""), marks }];
  });
}

function sizeOf(row: RoomRow, others: number): number | null {
  const told = row.platform === "telegram" ? Number(positionsOf(row.platform, row.account)[`${SIZE_SCOPE}${row.conversationId}`]) : 0;
  if (told > 1) return told;
  const joined = othersIn(openDatabase(defaultDbPath()), row.platform, row.chatId);
  return joined >= Math.max(2, others) ? joined + 1 : null;
}

function namesOf(others: readonly Speaker[], people: number | null): string {
  const names = others.flatMap(({ name }) => (name ? [name] : []));
  const shown = names.slice(0, names.length === 3 ? 3 : 2);
  const more = Math.max(names.length, (people ?? 1) - 1) - shown.length;
  if (!shown.length) return "A group chat";
  if (more > 0) return `${shown.join(", ")} and ${more.toLocaleString("en")} other${more === 1 ? "" : "s"}`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}` : `${shown[0]} and others`;
}

export function roomOf(row: RoomRow): CardRoom | null {
  if (threaded.has(row.platform)) return null;
  const place = serverOfChat(row.platform, row.account, row.conversationId);
  const others = othersOf(row);
  const byPerson = Boolean(row.name) && others.some(({ marks }) => marks.includes(plainName(row.name!)));
  const named = byPerson ? null : row.name;
  const alone = others.length === 1 && !named && !place;
  const group = (row.platform === "twitter" && /^g\d/.test(row.conversationId)) || others.length > 1 || (row.kind !== "dm" && !alone);
  if (!place && !group) return null;
  const channel = Boolean(place) || !["dm", "group"].includes(row.kind);
  const server = place?.server.name ?? null;
  const people = place ? null : sizeOf(row, others.length);
  const name = place ? `#${place.channel ?? row.name ?? "channel"}` : (named ?? namesOf(others, people));
  return { kind: channel ? "channel" : "group", name, server, people, faces: others.filter((one) => one.name).slice(0, mostFaces).map((one) => ({ name: one.name, pictureUrl: pictureOf(row.platform, one.id) })) };
}

export function roomOfChat(chatId: string): CardRoom | null {
  const row = openDatabase(defaultDbPath()).prepare("SELECT chatId, platform, account, conversationId, kind, nullif(name, '') AS name FROM chats WHERE chatId = ?").get(chatId) as RoomRow | null;
  return row && roomOf(row);
}
