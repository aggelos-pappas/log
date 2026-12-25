import type { LogNotification } from "../../../../inbox/notifications/index.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";

export interface Opens {
  link: string | null;
  appLink: string | null;
}

interface ChatPlace {
  account: string;
  conversationId: string;
  serverId: string | null;
  kind: string;
}

type OpensChat = (chat: ChatPlace, messageId: string | null) => Opens;

const digits = /^\d+$/;
const discordPage = /^https:\/\/(?:ptb\.|canary\.)?discord\.com\/channels\/((?:@me|\d+)(?:\/\d+){1,2})\/?$/;
const homes: Partial<Record<Platform, Opens>> = {
  twitter: { link: "https://x.com/notifications", appLink: null },
  instagram: { link: "https://www.instagram.com/direct/inbox/", appLink: null },
  discord: { link: "https://discord.com/channels/@me", appLink: "discord://-/channels/@me" },
  telegram: { link: "https://web.telegram.org/a/", appLink: "tg://" },
  slack: { link: "https://app.slack.com/client", appLink: null },
  gmail: { link: "https://mail.google.com/mail/", appLink: null },
  linkedin: { link: "https://www.linkedin.com/messaging/", appLink: null },
  reddit: { link: "https://www.reddit.com/notifications", appLink: null },
};
const nowhere: Opens = { link: null, appLink: null };

const handleOf = (userId: string): string | null => {
  const row = openDatabase(defaultDbPath()).prepare("SELECT nullif(handle, '') AS handle FROM identities WHERE platform = 'telegram' AND userId = ?").get(userId) as { handle: string | null } | null;
  return row?.handle?.replace(/^@/, "") ?? null;
};

function telegramOpens({ conversationId }: ChatPlace, messageId: string | null): Opens {
  const [kind, id = ""] = conversationId.split(":");
  if (!digits.test(id)) return homes.telegram!;
  if (kind === "channel") return { link: `https://web.telegram.org/a/#-100${id}`, appLink: messageId ? `tg://privatepost?channel=${id}&post=${messageId}` : "tg://" };
  if (kind !== "user") return { link: `https://web.telegram.org/a/#-${id}`, appLink: "tg://" };
  const handle = handleOf(conversationId);
  return { link: `https://web.telegram.org/a/#${id}`, appLink: handle ? `tg://resolve?domain=${encodeURIComponent(handle)}` : "tg://" };
}

const chatOpens: Partial<Record<Platform, OpensChat>> = {
  twitter: ({ conversationId }) => ({ link: `https://x.com/messages/${conversationId.replace(":", "-")}`, appLink: null }),
  instagram: ({ conversationId }) => (digits.test(conversationId) ? { link: `https://www.instagram.com/direct/t/${conversationId}/`, appLink: null } : homes.instagram!),
  telegram: telegramOpens,
  discord: ({ conversationId, serverId, kind }, messageId) => {
    if (!digits.test(conversationId) || (kind === "channel" && !serverId)) return homes.discord!;
    const path = `${serverId || "@me"}/${conversationId}${messageId ? `/${messageId}` : ""}`;
    return { link: `https://discord.com/channels/${path}`, appLink: `discord://-/channels/${path}` };
  },
  slack: ({ conversationId, serverId }) => (serverId && /^[a-z0-9-]+$/.test(serverId) ? { link: `https://${serverId}.slack.com/archives/${encodeURIComponent(conversationId)}`, appLink: null } : homes.slack!),
  gmail: ({ account, conversationId }) => {
    const thread = /^thread-f:(\d+)$/.exec(conversationId)?.[1];
    return { link: `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}${thread ? `#all/${BigInt(thread).toString(16)}` : ""}`, appLink: null };
  },
};

function appFor(link: string): string | null {
  const path = discordPage.exec(link)?.[1];
  return path ? `discord://-/channels/${path}` : null;
}

export function opensOf(platform: Platform, one: LogNotification | null): Opens {
  if (!one) return nowhere;
  const direct = one.said?.url ?? one.target?.url;
  if (direct?.startsWith("https://")) return { link: direct, appLink: appFor(direct) };
  const home = homes[platform] ?? nowhere;
  if (!one.place) {
    const handle = platform === "twitter" ? one.people[0]?.handle?.replace(/^@/, "") : null;
    return handle ? { link: `https://x.com/${encodeURIComponent(handle)}`, appLink: null } : home;
  }
  const chat = openDatabase(defaultDbPath()).prepare("SELECT account, conversationId, serverId, kind FROM chats WHERE chatId = ?").get(one.place.chatId) as ChatPlace | null;
  if (!chat) return home;
  const said = one.said?.ref ? (openDatabase(defaultDbPath()).prepare("SELECT platformMessageId AS id FROM messages WHERE messageKey = ?").get(one.said.ref) as { id: string | null } | null) : null;
  return chatOpens[platform]?.(chat, said?.id && digits.test(said.id) ? said.id : null) ?? home;
}
