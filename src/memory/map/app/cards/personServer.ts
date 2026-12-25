import { sentOf } from "./sentServer.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { cardFor } from "../../../../people/client";
import { FACT_TITLES } from "../../../../memory/map/types";
import { keepServerIcons } from "../../../../inbox/profiles/serverIcons";
import { livePathOfFace } from "../../../../media/livePicture/faces.ts";
import { clipWords } from "../words/codes.ts";
import { serverOfChat } from "./chatServer.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import type { PersonContextCard } from "./types.ts";

interface SenderRow {
  userId: string;
  handle: string | null;
  lastMs: number;
}

const avatarHash = /^[0-9a-f]{16,128}$/;
export const factLimit = 4;
const roomLimit = 4;
const saidLimit = 220;
const wordless = "[attachment]";
const ownerSlots: ReadonlySet<string> = new Set(["promisedByOwner", "owes"]);
const iconRefreshMs = 10 * 60 * 1000;
let iconsKeptAt = 0;

const database = () => openDatabase(defaultDbPath());

export function pictureOf(platform: string, userId: string): string | null {
  const row = database().prepare("SELECT avatarHash FROM identityProfiles WHERE platform = ? AND userId = ?").get(platform, userId) as { avatarHash: string | null } | null;
  if (row?.avatarHash && avatarHash.test(row.avatarHash)) return `/api/avatar/${row.avatarHash}`;
  const mine = database().prepare("SELECT 1 FROM accounts WHERE platform = ? AND userId = ?").get(platform, userId);
  return (mine ? ownerPicture() : null) ?? livePathOfFace(platform, userId);
}

function ownerPicture(): string | null {
  const row = database()
    .prepare("SELECT p.avatarHash FROM accounts a JOIN identityProfiles p ON p.platform = a.platform AND p.userId = a.userId WHERE p.avatarHash IS NOT NULL ORDER BY (SELECT count(*) FROM chats c WHERE c.platform = a.platform AND c.account = a.account) DESC LIMIT 1")
    .get() as { avatarHash: string } | null;
  return row && avatarHash.test(row.avatarHash) ? `/api/avatar/${row.avatarHash}` : null;
}

export function ownerIdOf(platform: string): string | null {
  const row = database().prepare("SELECT userId FROM accounts WHERE platform = ? AND userId IS NOT NULL AND userId != '' LIMIT 1").get(platform) as { userId: string } | null;
  return row?.userId ?? null;
}

function membersOf(platform: string, chatId: string, leaveOut: readonly (string | null)[]): { name: string; pictureUrl: string | null }[] {
  const rows = database()
    .prepare(
      "SELECT ms.userId, coalesce(nullif(i.displayName, ''), nullif(i.handle, '')) AS name FROM memberships ms LEFT JOIN identities i ON i.platform = ms.platform AND i.userId = ms.userId WHERE ms.platform = ? AND ms.roomId = ? ORDER BY coalesce(ms.position, 1e9), ms.firstSeenAt LIMIT 12",
    )
    .all(platform, chatId) as { userId: string; name: string | null }[];
  return rows
    .filter((row) => row.name && !leaveOut.includes(row.userId))
    .slice(0, 3)
    .map((row) => ({ name: row.name!, pictureUrl: pictureOf(platform, row.userId) }));
}

function ownerPictureOf(platform: string): string | null {
  const row = database().prepare("SELECT userId FROM accounts WHERE platform = ? AND userId IS NOT NULL AND userId != '' LIMIT 1").get(platform) as { userId: string } | null;
  return row ? pictureOf(platform, row.userId) : null;
}

function serverOf(chatId: string): { name: string | null; iconUrl: string | null } {
  const chat = database().prepare("SELECT platform, account, conversationId FROM chats WHERE chatId = ?").get(chatId) as { platform: string; account: string; conversationId: string } | null;
  const place = chat ? serverOfChat(chat.platform, chat.account, chat.conversationId) : null;
  return { name: place?.server.name ?? null, iconUrl: place?.server.iconUrl ?? null };
}

function refreshServerIcons(): void {
  if (Date.now() - iconsKeptAt < iconRefreshMs) return;
  iconsKeptAt = Date.now();
  void keepServerIcons(database()).catch(() => undefined);
}

function recentSenders(platform: Platform, limit: number): SenderRow[] {
  return database()
    .prepare(
      "SELECT m.senderUserId AS userId, (SELECT nullif(i.handle, '') FROM identities i WHERE i.platform = c.platform AND i.userId = m.senderUserId) AS handle, max(coalesce(m.sentAtMs, 0)) AS lastMs FROM messages m JOIN chats c ON c.chatId = m.chatId WHERE c.platform = ? AND m.fromOwner = 0 AND m.senderUserId IS NOT NULL AND m.senderUserId != '' GROUP BY m.senderUserId ORDER BY lastMs DESC LIMIT ?",
    )
    .all(platform, limit) as SenderRow[];
}

export type PersonCard = Extract<ReturnType<typeof cardFor>, { ok: true }>["card"];

function contextOf(platform: Platform, card: PersonCard, userId: string, handle: string | null, lastMs: number, ownerPictureUrl: string | null, ownerId: string | null): PersonContextCard {
  const name = card.name ?? card.identities.find((identity) => identity.platform === platform)?.name ?? handle ?? "Someone";
  const here = card.perPlatform.find((stats) => stats.platform === platform);
  const how = here ? [`${here.theirs} from them`, `${here.ours} from you`, here.groups ? `${here.groups} group${here.groups === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ") : null;
  const said = [...card.last].reverse().find((line) => !line.fromOwner && line.platform === platform && line.text.trim());
  return {
    type: "personContext",
    platform,
    id: `${platform}:${userId || handle || name}`,
    at: lastMs ? new Date(lastMs).toISOString() : null,
    person: { name, handle, pictureUrl: userId ? pictureOf(platform, userId) : null, waitingOnYou: card.waitingOn === "owner" },
    ownerPictureUrl,
    how,
    talked: here ? { theirs: here.theirs + here.theirsInGroups, ours: here.ours, lastAt: here.lastAtMs ? new Date(here.lastAtMs).toISOString() : null } : null,
    facts: card.facts.slice(0, factLimit).map((fact) => ({ label: FACT_TITLES[fact.slot]?.(name) ?? fact.slot, value: clipWords(fact.quote || fact.text, 160), by: ownerSlots.has(fact.slot) ? "owner" : "them" })),
    said: said ? { ...sentOf(said.messageKey, said.text === wordless ? "" : said.text, saidLimit), at: said.at } : null,
    rooms: card.chats
      .filter((chat) => chat.platform === platform && !chat.oneToOne && chat.name)
      .slice(0, roomLimit)
      .map((chat) => {
        const server = serverOf(chat.chatId);
        return { chatId: chat.chatId, name: chat.name!.replace(/^#/, ""), server: server.name, serverIconUrl: server.iconUrl, others: chat.others, members: server.name ? [] : membersOf(platform, chat.chatId, [ownerId, userId]) };
      }),
  };
}

export function personContextCards(platform: Platform, limit: number): PersonContextCard[] {
  const handle = database();
  refreshServerIcons();
  const ownerPictureUrl = ownerPictureOf(platform);
  const ownerId = ownerIdOf(platform);
  const cards: PersonContextCard[] = [];
  for (const sender of recentSenders(platform, limit * 2)) {
    if (cards.length >= limit) break;
    const found = cardFor(handle, `${platform}:${sender.handle ?? sender.userId}`);
    if (!found.ok) continue;
    cards.push(contextOf(platform, found.card, sender.userId, sender.handle, sender.lastMs, ownerPictureUrl, ownerId));
  }
  return cards;
}

export interface KnownPerson {
  card: PersonCard;
  userId: string;
  context: PersonContextCard;
}

export function knownPerson(platform: Platform, who: string): KnownPerson | null {
  refreshServerIcons();
  const asked = who.replace(/^@/, "");
  const found = cardFor(database(), `${platform}:${asked}`);
  if (!found.ok) return null;
  const identity = found.card.identities.find((one) => one.platform === platform);
  const userId = identity?.userId ?? "";
  const handle = identity?.handle?.replace(/^@/, "") ?? (asked === userId ? null : asked);
  return { card: found.card, userId, context: contextOf(platform, found.card, userId, handle, 0, ownerPictureOf(platform), ownerIdOf(platform)) };
}

export const personContextFor = (platform: Platform, handle: string): PersonContextCard | null => knownPerson(platform, handle)?.context ?? null;
