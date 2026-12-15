import { db } from "../../../../inbox/store/index.ts";
import { graphPriorFor } from "../../../../relate/graph/index.ts";
import { chunkPlace, localEmbedder, openIndex, search, sendersOf, whereSaid } from "../../../../search/conversations/index.ts";
import type { ChunkSender, SearchHit } from "../../../../search/conversations/index.ts";
import { chatIdOf } from "../../../../storage/platform/helpers/ids.ts";
import { CHAT_TOPIC, LOG_MAP_LIMITS } from "../../../../memory/map/types.ts";
import type { LogMap, LogMapItem, LogMapLine } from "../../../../memory/map/types.ts";

export const MAP_SEARCH_HITS = 40;

export interface MapSearchHit {
  hit: SearchHit;
  senders: ChunkSender[];
  where: string;
}

export interface MapSearch {
  query: string;
  ms: number;
  people: string[];
  hits: MapSearchHit[];
}

export async function searchConversations(query: string, limit: number = MAP_SEARCH_HITS): Promise<MapSearch> {
  const started = performance.now();
  const embedder = localEmbedder();
  try {
    const index = await openIndex(embedder);
    try {
      const graph = await graphPriorFor(query).catch(() => null);
      const relation = graph ? (chunk: { platform: string; account: string; conversationId: string }) => graph.strength(chatIdOf(chunk.platform, chunk.account, chunk.conversationId)) : undefined;
      const hits = await search(index, query, { limit, fusion: "bayes", relation });
      const handle = db();
      return { query, ms: performance.now() - started, people: graph ? graph.people.map((p) => p.handle ?? p.key) : [], hits: hits.map((hit) => ({ hit, senders: sendersOf(handle, hit.chunk), where: whereSaid(hit.chunk.platform, chunkPlace(hit.chunk), hit.chunk.with, hit.chunk.account) })) };
    } finally {
      await index.close();
    }
  } finally {
    embedder.stop?.();
  }
}

const APPS: Readonly<Record<string, string>> = { twitter: "X", discord: "Discord", instagram: "Instagram", slack: "Slack", reddit: "Reddit", facebook: "Facebook", linkedin: "LinkedIn", telegram: "Telegram", gmail: "Gmail" };

const cut = (text: string, n: number): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > n ? `${flat.slice(0, n - 1)}…` : flat;
};

function linesOf(text: string, at: string | null): LogMapLine[] {
  return text.split("\n").filter((l) => l.trim()).slice(0, LOG_MAP_LIMITS.linesBefore + LOG_MAP_LIMITS.linesAfter + 1).map((l) => {
    const split = /^([^:]{1,60}):\s(.*)$/.exec(l);
    const who = split ? split[1].trim() : null;
    const mine = who !== null && /^(you|me)$/i.test(who);
    return { who: mine ? null : who, mine, text: cut(split ? split[2] : l, LOG_MAP_LIMITS.line), at, avatar: null };
  });
}

export function searchItemsOf(found: MapSearch): LogMapItem[] {
  return found.hits.map(({ hit, senders, where }) => {
    const c = hit.chunk;
    const person = senders.find((s) => s.label)?.label ?? c.with[0] ?? null;
    return { id: `search:${c.id}`, kind: "chat" as const, title: cut(`Said ${where}`, LOG_MAP_LIMITS.title), preview: cut(c.text, LOG_MAP_LIMITS.preview), body: cut(c.text, LOG_MAP_LIMITS.body), at: c.at, topic: CHAT_TOPIC, app: APPS[c.platform] ?? c.platform, person, ring: null, source: where, mine: false, lines: linesOf(c.text, c.at), avatar: null, chat: { platform: c.platform, account: c.account, conversationId: c.conversationId } };
  });
}

export function withSearch(map: LogMap, found: MapSearch): LogMap {
  const items = searchItemsOf(found);
  if (!items.length) return map;
  const known = new Set(map.items.map((i) => i.chat ? `${i.chat.platform}:${i.chat.account}:${i.chat.conversationId}` : i.id));
  const fresh = items.filter((i) => !i.chat || !known.has(`${i.chat.platform}:${i.chat.account}:${i.chat.conversationId}`));
  return { ...map, items: [...fresh, ...map.items], counts: { ...map.counts, shown: map.counts.shown + fresh.length }, query: found.query, rev: `${map.rev}:search:${found.query}:${fresh.length}` };
}
