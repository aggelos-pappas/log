import type { Database } from "bun:sqlite";
import { readSession, sessionLive } from "../../../inbox/relay/index.ts";
import { behindOf, db } from "../../../inbox/store/index.ts";
import { cursorOf, deferredOf } from "../../../indexPass/index.ts";
import { PLATFORM_LABELS, PLATFORMS } from "../../runner/helpers/index.ts";
import { signedInAccounts, WATCHER_PLATFORMS } from "../../../platformKit/watcher/index.ts";
import type { WatcherPlatform } from "../../../platformKit/watcher/index.ts";
import { personKeyOf } from "../../../twitter/dm/person/client.ts";

export type SearchBehindReason = "noLiveOwner" | "signedOut" | "notWatched" | "catchingUp" | "catchUpRefused" | "notIndexed" | "unknown";

export interface SearchBehind {
  platform: string;
  account: string;
  reason: SearchBehindReason;
  since: string | null;
  messages: number;
  detail: string;
}

interface PendingRow {
  id: string;
  conversationId: string;
  sentAt: string;
}

export const searchBehindDeps: { accounts: (platform: WatcherPlatform) => string[]; live: (platform: string, account: string) => boolean } = {
  accounts: signedInAccounts,
  live: (platform, account) => sessionLive(readSession(platform, account)),
};

interface SavedAccount {
  platform: string;
  account: string;
}

const labelOf = (platform: string): string => (PLATFORM_LABELS as Record<string, string>)[platform] ?? platform;

const isWatched = (platform: string): platform is WatcherPlatform => (WATCHER_PLATFORMS as readonly string[]).includes(platform);

function pendingRows(handle: Database, platform: string, account: string): PendingRow[] {
  const read = "SELECT COALESCE(m.platformMessageId, m.messageKey) AS id, c.conversationId, m.sentAt, m.text FROM messages m JOIN chats c ON c.chatId = m.chatId";
  const rows = handle.prepare(`${read} WHERE m.seq > ? AND c.platform = ? AND c.account = ?`).all(cursorOf(handle), platform, account) as (PendingRow & { text: string })[];
  const late = handle.prepare(`${read} WHERE m.chatId = ? AND m.seq > ? AND m.seq <= ? AND c.platform = ? AND c.account = ?`);
  for (const [chatId, span] of Object.entries(deferredOf(handle))) rows.push(...(late.all(chatId, span.from, span.through, platform, account) as (PendingRow & { text: string })[]));
  return rows.filter((m) => (m.text ?? "").trim()).sort((a, b) => a.sentAt.localeCompare(b.sentAt));
}

function notIndexed(handle: Database, platform: string, account: string): PendingRow[] {
  const pending = pendingRows(handle, platform, account);
  if (!pending.length) return [];
  const people = new Set(pending.map((m) => (platform === "twitter" ? personKeyOf(m.conversationId) : null)).filter((k) => k !== null));
  const chats = new Set(pending.map((m) => m.conversationId));
  const conversations = (handle.prepare("SELECT DISTINCT conversationId FROM searchChunks WHERE platform = ? AND account = ?").all(platform, account) as { conversationId: string }[]).map((c) => c.conversationId).filter((id) => chats.has(id) || (people.size > 0 && people.has(personKeyOf(id))));
  const chunks = handle.prepare("SELECT messageIds FROM searchChunks WHERE platform = ? AND account = ? AND conversationId = ?");
  const held = new Set(conversations.flatMap((id) => (chunks.all(platform, account, id) as { messageIds: string }[]).flatMap((c) => JSON.parse(c.messageIds) as string[])));
  return pending.filter((m) => !held.has(m.id));
}

function connectionBehind(handle: Database, platform: string, account: string, signedIn: boolean): SearchBehind[] {
  const said = `${labelOf(platform)} ${account}`;
  const newest = (handle.prepare("SELECT MAX(lastMessageAt) AS at FROM chats WHERE platform = ? AND account = ?").get(platform, account) as { at: string | null }).at;
  if (!isWatched(platform)) return [{ platform, account, reason: "notWatched", since: newest, messages: 0, detail: `${said} has no live watcher to keep it current${newest ? `, newest saved message ${newest}` : ""}` }];
  const gap = behindOf(platform, account);
  const row = handle.prepare("SELECT heartbeat FROM owners WHERE platform = ? AND account = ?").get(platform, account) as { heartbeat: string } | null;
  const since = gap?.fromAt ?? row?.heartbeat ?? newest;
  if (!signedIn) return [{ platform, account, reason: "signedOut", since, messages: 0, detail: `${said} is signed out${since ? `, so messages after ${since} may be missing` : ", so new messages may be missing"}` }];
  if (!searchBehindDeps.live(platform, account)) return [{ platform, account, reason: "noLiveOwner", since, messages: 0, detail: `${said} has no live watcher${since ? `, so messages after ${since} may be missing` : ", so new messages may be missing"}` }];
  if (!gap) return [];
  const refused = gap.status === "refused";
  return [{ platform, account, reason: refused ? "catchUpRefused" : "catchingUp", since: gap.fromAt, messages: 0, detail: refused ? `${said} couldn't catch up from ${gap.fromAt}${gap.detail ? ` (${gap.detail})` : ""}` : `${said} is still catching up from ${gap.fromAt}` }];
}

export function searchBehind(filter: { platform?: string; account?: string } = {}, handle: Database = db()): SearchBehind[] {
  const platforms = PLATFORMS.filter((p) => !filter.platform || p === filter.platform);
  const signedIn = new Set(platforms.filter(isWatched).flatMap((platform) => searchBehindDeps.accounts(platform).map((account) => `${platform}:${account}`)));
  const known = new Map<string, SavedAccount>();
  for (const key of signedIn) known.set(key.toLowerCase(), { platform: key.slice(0, key.indexOf(":")), account: key.slice(key.indexOf(":") + 1) });
  for (const row of handle.prepare("SELECT DISTINCT platform, account FROM chats").all() as SavedAccount[]) {
    const key = `${row.platform}:${row.account}`.toLowerCase();
    if ((platforms as readonly string[]).includes(row.platform) && !known.has(key)) known.set(key, row);
  }
  const accounts = [...known.values()].filter((a) => !filter.account || a.account.toLowerCase() === filter.account.toLowerCase());
  if (!accounts.length && (filter.platform || filter.account)) return [{ platform: filter.platform ?? "any", account: filter.account ?? "any", reason: "notWatched", since: null, messages: 0, detail: `nothing is saved from ${[filter.platform ? labelOf(filter.platform) : "", filter.account ?? ""].filter(Boolean).join(" ")}, so a search there can't find anything` }];
  return accounts.flatMap(({ platform, account }) => {
    const missing = notIndexed(handle, platform, account);
    const unindexed: SearchBehind[] = missing.length ? [{ platform, account, reason: "notIndexed", since: missing[0].sentAt, messages: missing.length, detail: `${labelOf(platform)} ${account} has ${missing.length} saved message(s) the search index doesn't hold yet, the oldest from ${missing[0].sentAt}` }] : [];
    return [...connectionBehind(handle, platform, account, signedIn.has(`${platform}:${account}`)), ...unindexed];
  });
}

export function behindLines(behind: readonly SearchBehind[]): string[] {
  const quiet = (b: SearchBehind): boolean => b.reason === "signedOut" || b.reason === "notWatched";
  const still = behind.filter(quiet);
  return [...behind.filter((b) => !quiet(b)).map((b) => `>>> BEHIND: ${b.detail}`), ...(still.length ? [`>>> NOT KEPT CURRENT: ${still.map((b) => b.detail).join("; ")}`] : [])];
}

export function behindNow(filter: { platform?: string; account?: string }): SearchBehind[] {
  try {
    return searchBehind(filter);
  } catch (error) {
    return [{ platform: filter.platform ?? "any", account: filter.account ?? "any", reason: "unknown", since: null, messages: 0, detail: `whether the messages are current couldn't be read (${error instanceof Error ? error.message : String(error)})` }];
  }
}
