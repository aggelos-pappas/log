import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { readBlobBytes } from "../../../../storage/platform/client";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { keptServer } from "../../../../inbox/profiles/serverIcons";
import { CATALOG_PLATFORMS, placeOf } from "../../../../storage/platform/helpers/places";
import type { CardServer, ChatMessageCard, ChatSent } from "./types.ts";

interface LatestRow {
  chatId: string;
  platform: Platform;
  account: string;
  conversationId: string;
  kind: ChatMessageCard["chatKind"];
  name: string | null;
  messageKey: string;
  senderUserId: string;
  senderLabel: string | null;
  fromOwner: number;
  sentAt: string;
  text: string;
}

interface PersonRow {
  userId: string;
  name: string | null;
  avatarHash: string | null;
}

const database = () => openDatabase(defaultDbPath());
const postLink = /^\s*https?:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/(\d+)\S*\s*$/i;
const avatarHash = /^[0-9a-f]{16,128}$/;

const sentFromAttachment: Record<string, ChatSent> = { image: "picture", video: "video", gif: "gif", audio: "voiceNote", file: "file" };

export function personOf(platform: string, userId: string): PersonRow {
  const row = database()
    .prepare(
      "SELECT i.userId, coalesce(nullif(i.displayName, ''), nullif(i.handle, ''), (SELECT nullif(p.name, '') FROM people p WHERE p.platform = i.platform AND p.userId = i.userId LIMIT 1)) AS name, f.avatarHash FROM identities i LEFT JOIN identityProfiles f ON f.platform = i.platform AND f.userId = i.userId WHERE i.platform = ? AND i.userId = ?",
    )
    .get(platform, userId) as PersonRow | null;
  return row ?? { userId, name: null, avatarHash: null };
}

function ownerIdOf(platform: string, account: string): string | null {
  const row = database().prepare("SELECT userId FROM accounts WHERE platform = ? AND account = ?").get(platform, account) as { userId: string } | null;
  return row?.userId ?? null;
}

function whereOf(row: LatestRow, ownerId: string | null): string | null {
  if (row.name) return row.name;
  const members = database()
    .prepare("SELECT userId FROM memberships WHERE platform = ? AND roomId = ? ORDER BY coalesce(position, 1e9), firstSeenAt")
    .all(row.platform, row.chatId) as { userId: string }[];
  const others = members.filter((member) => member.userId !== ownerId && member.userId !== row.senderUserId).map((member) => personOf(row.platform, member.userId).name).filter((name): name is string => Boolean(name));
  if (!others.length) return null;
  const head = ["You", others[0]];
  return others.length > 1 ? `${head.join(", ")} and ${others.length - 1} other${others.length - 1 === 1 ? "" : "s"}` : head.join(" and ");
}

export interface KeptAttachment {
  kind: string;
  n: number;
  url: string | null;
  path: string | null;
}

export function attachmentOf(messageKey: string): KeptAttachment | null {
  return database().prepare("SELECT kind, n, url, path FROM attachments WHERE messageKey = ? ORDER BY n LIMIT 1").get(messageKey) as KeptAttachment | null;
}

export function pictureOfAttachment(messageKey: string, attachment: KeptAttachment | null): string | null {
  if (!attachment || (attachment.kind !== "image" && attachment.kind !== "gif")) return null;
  if (attachment.path) return `/api/attachment?key=${encodeURIComponent(messageKey)}&n=${attachment.n}`;
  return attachment.url?.startsWith("https://") ? attachment.url : null;
}

export function attachmentPath(messageKey: string, n: number): string | null {
  const row = database().prepare("SELECT path FROM attachments WHERE messageKey = ? AND n = ? AND kind IN ('image', 'gif')").get(messageKey, n) as { path: string | null } | null;
  return row?.path ?? null;
}

export function serverOfChat(platform: string, account: string, conversationId: string): { server: CardServer; channel: string | null } | null {
  const handle = database();
  const place = placeOf(handle, platform, account, conversationId);
  const stored = handle.prepare("SELECT serverId, nullif(name, '') AS name FROM chats WHERE platform = ? AND account = ? AND conversationId = ? AND kind != 'dm'").get(platform, account, conversationId) as { serverId: string | null; name: string | null } | null;
  const serverId = place?.serverId ?? stored?.serverId ?? null;
  const kept = serverId ? keptServer(handle, platform, serverId) : null;
  const name = place?.server ?? kept?.name;
  if (!name) return null;
  const hash = kept?.iconHash;
  return { server: { name, iconUrl: hash && avatarHash.test(hash) ? `/api/avatar/${hash}` : null }, channel: place?.name ?? stored?.name ?? null };
}

export function groupChatCards(platform: Platform, limit: number): ChatMessageCard[] {
  const rows = database()
    .prepare(
      "SELECT c.chatId, c.platform, c.account, c.conversationId, c.kind, nullif(c.name, '') AS name, m.messageKey, m.senderUserId, m.senderLabel, m.fromOwner, m.sentAt, m.text FROM chats c JOIN messages m ON m.seq = (SELECT seq FROM messages WHERE chatId = c.chatId ORDER BY coalesce(sentAtMs, 0) DESC, seq DESC LIMIT 1) WHERE c.kind IN (SELECT value FROM json_each(?)) AND c.platform = ? ORDER BY coalesce(m.sentAtMs, 0) DESC LIMIT ?",
    )
    .all(JSON.stringify(CATALOG_PLATFORMS.includes(platform) ? ["group", "channel", "thread", "forumPost"] : ["group"]), platform, limit) as LatestRow[];
  return rows.map((row) => {
    const ownerId = ownerIdOf(row.platform, row.account);
    const sender = personOf(row.platform, row.senderUserId);
    const attachment = attachmentOf(row.messageKey);
    const post = row.text.match(postLink);
    const sent: ChatSent = post ? "post" : attachment && !row.text.trim() ? sentFromAttachment[attachment.kind] ?? "file" : "text";
    const thumbnail = pictureOfAttachment(row.messageKey, attachment);
    const place = row.kind === "group" ? null : serverOfChat(row.platform, row.account, row.conversationId);
    return {
      type: "chatMessage",
      platform: row.platform,
      id: row.messageKey,
      account: row.account,
      chatKind: row.kind,
      at: row.sentAt,
      sender: {
        name: row.fromOwner ? "You" : sender.name ?? row.senderLabel ?? "Someone",
        pictureUrl: sender.avatarHash && avatarHash.test(sender.avatarHash) ? `/api/avatar/${sender.avatarHash}` : null,
        isYou: Boolean(row.fromOwner),
      },
      chatId: row.chatId,
      server: place?.server ?? null,
      where: place ? `#${place.channel ?? "channel"}` : whereOf(row, ownerId),
      text: row.text.trim(),
      sent,
      postId: post?.[1] ?? null,
      thumbnailUrl: thumbnail,
    };
  });
}

export function avatarBytes(hash: string): Uint8Array | null {
  if (!avatarHash.test(hash)) return null;
  return readBlobBytes(database(), hash);
}
