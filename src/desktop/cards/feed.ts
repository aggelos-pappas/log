import { harnessOff } from "../../agentHooks/harness/off/client.ts";
import { withoutIgnored } from "../../inbox/ignore/index.ts";
import { judgedMessages } from "../../inbox/judge/index.ts";
import { type LogNotification, type NotificationAction, NOTIFICATION_ACTIONS, notificationsOf } from "../../inbox/notifications/index.ts";
import { inboxMark, quietUntil, waitForInbox } from "../../inbox/push/index.ts";
import { db, eventsAfter } from "../../inbox/store/index.ts";
import { inboxRoot } from "../../inbox/watch/index.ts";
import type { InboxMessage } from "../../inbox/watch/types.ts";
import { screenOf } from "../../memory/map/app/screens/screensServer.ts";
import { hatedKeyOf, hatedKeys } from "../../people/hated/index.ts";
import { chatIdOf } from "../../storage/platform/index.ts";
import { readSettings } from "./settings.ts";
import type { DesktopCard } from "./types.ts";

const waitMs = 30_000;
const busyRetryMs = 1500;
const writingMs = 3 * 60_000;
const groupGapMs = 5 * 60_000;
const freshMs = 15 * 60_000;
const looked = 40;
const mostAtOnce = 6;
const recentKept = 3;
const chatActions: readonly NotificationAction[] = ["message", "mention", "reply"];
const postActions = NOTIFICATION_ACTIONS.filter((action) => action !== "message" && action !== "call");

interface FeedMemory {
  lastSeq: number;
  groupShownAt: Map<string, number>;
  posts: Map<string, number>;
}

const newestSeq = (): number => (db().prepare("SELECT COALESCE(MAX(seq), 0) AS n FROM events").get() as { n: number }).n;

export function feedMemory(lastSeq: number = newestSeq()): FeedMemory {
  return { lastSeq, groupShownAt: new Map(), posts: new Map() };
}

function hatedOnly(one: LogNotification, hated: ReadonlySet<string>): boolean {
  return one.people.length > 0 && one.people.every((person) => hated.has(hatedKeyOf(one.platform, person.userId)));
}

function ownerWriting(chatId: string, now: number): boolean {
  const row = db().prepare("SELECT MAX(sentAtMs) AS at FROM messages WHERE chatId = ? AND fromOwner = 1").get(chatId) as { at: number | null };
  return row.at !== null && now - row.at < writingMs;
}

function chatCards(lastSeq: number, memory: FeedMemory, muted: ReadonlySet<string>, hated: ReadonlySet<string>, now: number): DesktopCard[] {
  const messages = eventsAfter(lastSeq, { type: "message" })
    .filter((row) => row.source !== "backfill")
    .map((row): InboxMessage => ({ platform: row.platform, account: row.account, conversationId: row.conversationId, with: row.withWho ?? "", text: row.text ?? "", at: row.receivedAt, box: "inbox", seenAt: row.receivedAt }));
  const chats = new Map(judgedMessages(withoutIgnored(messages)).messages.map((one) => [chatIdOf(one.platform, one.account, one.conversationId), one.platform]));
  const cards: DesktopCard[] = [];
  for (const platform of new Set(chats.values())) {
    const newest = new Map<string, LogNotification>();
    for (const one of notificationsOf(db(), { platform, actions: chatActions, limit: looked })) if (one.place && !newest.has(one.place.chatId)) newest.set(one.place.chatId, one);
    for (const [chatId, one] of newest) {
      if (!chats.has(chatId) || muted.has(chatId) || hatedOnly(one, hated) || ownerWriting(chatId, now)) continue;
      const chatter = one.place?.kind !== "dm" && one.action === "message";
      const onlyIfShown = chatter && now - (memory.groupShownAt.get(chatId) ?? 0) < groupGapMs;
      if (chatter && !onlyIfShown) memory.groupShownAt.set(chatId, now);
      cards.push({ key: chatId, screen: screenOf(one), ...(onlyIfShown ? { onlyIfShown } : {}) });
    }
  }
  return cards;
}

function postCards(lastSeq: number, memory: FeedMemory, hated: ReadonlySet<string>, now: number): DesktopCard[] {
  const platforms = new Set(eventsAfter(lastSeq, { type: "notification" }).map((row) => row.platform));
  return [...platforms].flatMap((platform) =>
    notificationsOf(db(), { platform, actions: postActions, limit: looked })
      .filter((one) => !one.place && now - Date.parse(one.at ?? "") < freshMs && !hatedOnly(one, hated))
      .filter((one) => {
        const seen = memory.posts.get(one.id) ?? 0;
        memory.posts.set(one.id, Math.max(seen, one.people.length));
        return one.people.length > seen;
      })
      .map((one) => ({ key: one.id, screen: screenOf(one) })),
  );
}

export function newCards(memory: FeedMemory, now: number = Date.now()): DesktopCard[] {
  const from = memory.lastSeq;
  const latest = newestSeq();
  if (latest <= from) return [];
  const hated = hatedKeys(db());
  const cards = [...chatCards(from, memory, new Set(readSettings().muted), hated, now), ...postCards(from, memory, hated, now)];
  memory.lastSeq = latest;
  return cards.sort((left, right) => (left.screen.example?.at ?? "").localeCompare(right.screen.example?.at ?? "")).slice(-mostAtOnce);
}

export function recentCards(): DesktopCard[] {
  const muted = new Set(readSettings().muted);
  const hated = hatedKeys(db());
  const platforms = (db().prepare("SELECT DISTINCT platform FROM accounts").all() as { platform: string }[]).map((row) => row.platform);
  const newest = new Map<string, LogNotification>();
  const all = platforms.flatMap((platform) => notificationsOf(db(), { platform, limit: looked })).sort((left, right) => (right.at ?? "").localeCompare(left.at ?? ""));
  for (const one of all) {
    const key = one.place?.chatId ?? one.id;
    if (newest.size < recentKept && !newest.has(key) && !muted.has(key) && !hatedOnly(one, hated)) newest.set(key, one);
  }
  return [...newest].reverse().map(([key, one]) => ({ key, screen: screenOf(one) }));
}

export async function followCards(emit: (cards: DesktopCard[]) => void, going: () => boolean): Promise<void> {
  const memory = feedMemory();
  while (going()) {
    const since = inboxMark();
    try {
      if (harnessOff() || quietUntil(Date.now())) memory.lastSeq = newestSeq();
      else {
        const cards = newCards(memory);
        if (cards.length) emit(cards);
      }
    } catch (error) {
      if (!/SQLITE_BUSY|database is locked/i.test(String((error as { code?: string }).code ?? error))) throw error;
      await Bun.sleep(busyRetryMs);
      continue;
    }
    await waitForInbox(inboxRoot(), waitMs, since);
  }
}
