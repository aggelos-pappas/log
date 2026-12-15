import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";
import { notificationStorePath, queryNotifications, readNotificationStore } from "../../../../twitter/notification/feed/client";
import type { TwitterNotification } from "../../../../twitter/notification/feed/types";
import type { CardPerson, CardsAnswer, TwitterLikeCard } from "./types.ts";

function twitterAccounts(): string[] {
  const rows = openDatabase(defaultDbPath()).prepare("SELECT DISTINCT account FROM engineState WHERE platform = 'twitter' AND store = 'xNotifications'").all() as { account: string }[];
  return rows.map((row) => row.account);
}

function personOf(row: TwitterNotification): CardPerson {
  return { name: row.name ?? null, handle: row.handle ?? null, pictureUrl: row.pictureUrl ?? null, verified: row.verified ?? null, followers: row.followers ?? null, followsYou: row.followsYou ?? null };
}

function groupKey(row: TwitterNotification): string {
  return row.notificationId ? `notification:${row.notificationId}:${row.postId ?? ""}` : `post:${row.postId ?? row.key}:${row.at?.slice(0, 10) ?? ""}`;
}

function likeCardOf(rows: TwitterNotification[], account: string): TwitterLikeCard {
  const first = rows[0];
  const withMedia = rows.find((row) => row.postMedia?.length) ?? first;
  const media = (withMedia.postMedia ?? []).map((item) => ({ type: item.type, url: item.url, width: item.width ?? null, height: item.height ?? null }));
  const replyOf = rows.find((row) => row.postReplyTo)?.postReplyTo;
  return {
    type: rows.length > 1 ? "twitterLikeGroup" : media.length ? "twitterLikeMedia" : "twitterLike",
    platform: "twitter",
    id: groupKey(first),
    account,
    at: rows.reduce<string | null>((latest, row) => (row.at && (!latest || row.at > latest) ? row.at : latest), null),
    people: rows.map(personOf),
    post: { id: first.postId ?? null, text: first.postText ?? null, url: first.postUrl ?? null, isReply: Boolean(replyOf) || /^@\w+/.test(first.postText ?? ""), media },
  };
}

export function twitterLikeCards(limit: number): CardsAnswer {
  const cards: TwitterLikeCard[] = [];
  for (const account of twitterAccounts()) {
    const groups = new Map<string, TwitterNotification[]>();
    for (const row of queryNotifications(readNotificationStore(notificationStorePath(account)), { kinds: ["like"] })) {
      const key = groupKey(row);
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    for (const rows of groups.values()) cards.push(likeCardOf(rows, account));
  }
  cards.sort((left, right) => (right.at ?? "").localeCompare(left.at ?? ""));
  return { cards: cards.slice(0, limit), source: "log.db engineState xNotifications" };
}
