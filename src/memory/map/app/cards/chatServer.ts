import { livePathOfFace } from "../../../../media/livePicture/faces.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { faceBytes } from "../../../../media/livePicture/sharper.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { keptServer } from "../../../../inbox/profiles/serverIcons";
import { CATALOG_PLATFORMS, placeOf } from "../../../../storage/platform/helpers/places";
import { roomOf } from "./roomServer.ts";
import { sentOf } from "./sentServer.ts";
import type { CardServer, ChatMessageCard } from "./types.ts";

interface LatestRow {
  chatId: string;
  platform: Platform;
  account: string;
  conversationId: string;
  kind: string;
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
const avatarHash = /^[0-9a-f]{16,128}$/;

export function personOf(platform: string, userId: string): PersonRow {
  const row = database()
    .prepare(
      "SELECT i.userId, coalesce(nullif(i.displayName, ''), nullif(i.handle, ''), (SELECT nullif(p.name, '') FROM people p WHERE p.platform = i.platform AND p.userId = i.userId LIMIT 1)) AS name, f.avatarHash FROM identities i LEFT JOIN identityProfiles f ON f.platform = i.platform AND f.userId = i.userId WHERE i.platform = ? AND i.userId = ?",
    )
    .get(platform, userId) as PersonRow | null;
  return row ?? { userId, name: null, avatarHash: null };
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
    const sender = personOf(row.platform, row.senderUserId);
    const place = serverOfChat(row.platform, row.account, row.conversationId);
    return {
      ...sentOf(row.messageKey, row.text),
      type: "chatMessage",
      platform: row.platform,
      id: row.messageKey,
      account: row.account,
      at: row.sentAt,
      sender: {
        name: row.fromOwner ? "You" : sender.name ?? row.senderLabel ?? "Someone",
        pictureUrl: sender.avatarHash && avatarHash.test(sender.avatarHash) ? `/api/avatar/${sender.avatarHash}` : livePathOfFace(row.platform, row.senderUserId),
        isYou: Boolean(row.fromOwner),
      },
      chatId: row.chatId,
      server: place?.server ?? null,
      room: roomOf(row),
      where: row.name,
    };
  });
}

export async function avatarBytes(hash: string): Promise<Uint8Array | null> {
  return avatarHash.test(hash) ? faceBytes(hash) : null;
}
