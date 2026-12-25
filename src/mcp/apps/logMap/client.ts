import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { timed, timedSync } from "../../../observability/timing/index.ts";
import { glassCardsRules } from "./widget/glassCards.ts";
import { fingerprintOf, MEMORY_FINGERPRINT, PEOPLE_FINGERPRINT } from "../../../storage/version/index.ts";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { db } from "../../../inbox/store/index.ts";
import { threadOpenGraph } from "../../../memory/map/helpers/threadOpenGraph.ts";
import { threadMedia } from "../../../memory/map/helpers/threadMedia.ts";
import type { ThreadLink } from "../../../memory/map/helpers/threadLinks.ts";
import { kitMapOf, kitThreadOf } from "../../../memory/map/helpers/kitShape.ts";
import { dressedCards, KIT_CARDS_DEPS, rememberedCardDeps, runKitCards } from "../kitCards/client.ts";
import type { KitRecipePlace } from "../kitCards/recipes/index.ts";
import { KIT_CARDS_LIMITS } from "../kitCards/types.ts";
import { drawnAround, drawnStart, withRepliesAsk } from "../mapCards/client.ts";
import { searchItemsOf } from "./helpers/search.ts";
import { wayCards } from "../kitCards/recipes/index.ts";
import type { RouteCards } from "../../../memory/map/index.ts";
import type { KitCard } from "../kitCards/types.ts";
import { contextKey, contextListOf, contextPeopleOf, contextText, onlyRoutes, withContextCards, withRouteCards, withVoiceNotes, findItems, logMapOf, logMapText, personThreadOf, regionsOf, savedFaceOf, withRelate } from "../../../memory/map/index.ts";
import type { ContextItem, RelateContext } from "../../../memory/map/index.ts";
import { searchConversations, withSearch } from "./helpers/search.ts";
import { gatherContext } from "../../../memory/context/index.ts";
import type { GatherDeps } from "../../../memory/context/index.ts";
import { openMemory, searchMemory } from "../../../memory/index.ts";
import type { MemoryHit } from "../../../memory/index.ts";
import { localEmbedder } from "../../../search/conversations/index.ts";
import type { Database } from "bun:sqlite";
import type { MapSearch } from "./helpers/search.ts";
import { machineText, MACHINE_LIMITS, MACHINE_PLATFORMS, relateMachine } from "../../../relate/machine/index.ts";
import type { MachineAnswer, MachineAsk, MachinePlatform } from "../../../relate/machine/index.ts";
import { ownerRequest } from "../../../relate/owner/helpers/link.ts";
import { LOG_MAP_GROUPINGS, LOG_MAP_LIMITS } from "../../../memory/map/types.ts";
import type { LogMap, LogMapAsk, LogMapGrouping, LogMapItem, PersonThread, PersonThreadAsk } from "../../../memory/map/types.ts";
import { rulesLine } from "../../server/helpers/agentRules.ts";
import { guideLine } from "../../server/helpers/guides.ts";
import { MCP_APP_MIME_TYPE } from "../browserView/types.ts";
import type { AppCsp } from "../meta.ts";
import { appResourceMeta } from "../meta.ts";
import { REPORT_VIEW_META_KEY } from "../report/types.ts";
import type { MapStart } from "../../../memory/map/app/apiTypes.ts";
import { readBlobBytes } from "../../../storage/platform/index.ts";
import { KIT_LOOKS, kitDist, kitMapUrl, kitOrigin, kitThreadUrl, serveKit, kitWidgetFiles, withPicturesInline } from "./helpers/index.ts";
import { logMapUri } from "./helpers/buildId.ts";
import type { KitFeed } from "./helpers/index.ts";
import { LOG_MAP_DESCRIPTION, LOG_MAP_KEEP_MS, LOG_MAP_MAX_DATA_GZ, LOG_MAP_WARM_MS, LOG_MAP_OUTPUT_SCHEMA, LOG_MAP_TOOL } from "./types.ts";

export interface LogMapServer {
  logMapHtml: () => Promise<string>;
  logMapPreviewHtml: (baked: unknown) => Promise<string>;
}

const LOG_MAP_SERVER = fileURLToPath(new URL("./widget/server.ts", import.meta.url));
let logMapServer: Promise<LogMapServer> | null = null;
export const loadLogMapServer = (): Promise<LogMapServer> => (logMapServer ??= import(LOG_MAP_SERVER) as Promise<LogMapServer>);

type ObjectSchema = { type: "object"; [key: string]: unknown };

export interface LogMapToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: ObjectSchema;
  outputSchema: ObjectSchema;
  annotations: { title: string; readOnlyHint: true; destructiveHint: false; idempotentHint: true; openWorldHint: false };
  _meta?: Record<string, unknown>;
}

export interface LogMapView {
  [key: string]: unknown;
  url: string;
  rev: string;
  ask: Record<string, unknown>;
  look?: string;
}

export interface LogMapDeps {
  read: (ask: LogMapAskIn) => LogMap;
  shared: (ask: LogMapAskIn) => Promise<LogMap>;
  thread: (ask: PersonThreadAsk) => PersonThread | null;
  face: (ask: { person: string; platform: string | null; userId?: string | null }) => string | null;
  kit: () => string | null;
  serve: (dist: string, feed: Partial<KitFeed>) => string;
  avatar: (hash: string) => Uint8Array | null;
  relate: (ask: MachineAsk) => Promise<MachineAnswer>;
  search: (query: string) => Promise<MapSearch>;
  memories: (words: string) => Promise<MemoryHit[]>;
  handle: () => Database | null;
}

let keptMemories: { words: string; version: string; hits: MemoryHit[] } | null = null;

export async function memoriesFor(words: string): Promise<MemoryHit[]> {
  const version = fingerprintOf(db(), MEMORY_FINGERPRINT);
  if (keptMemories && keptMemories.words === words && keptMemories.version === version) return keptMemories.hits;
  const embedder = localEmbedder();
  try {
    const hits = await searchMemory(openMemory(), embedder, words, { limit: 5 });
    keptMemories = { words, version, hits };
    return hits;
  } finally {
    embedder.stop?.();
  }
}

export type LogMapAskIn = { query: string | null; find?: string | null; limit: number | null; from?: 'memories' | 'waiting' | 'relationships' };

export const plainAsk = (ask: LogMapAskIn): LogMapAsk => ({ query: ask.query, ...(ask.find !== undefined ? { find: ask.find } : {}), limit: ask.limit, ...(ask.from === "waiting" ? { from: "waiting" as const } : {}) });

export async function sharedLogMap(ask: LogMapAskIn): Promise<LogMap> {
  const plain = plainAsk(ask);
  const reply = plain.from ? null : await ownerRequest<LogMap>(db(), "logMap", plain);
  return reply?.ok ? reply.value : logMapOf(db(), plain);
}

export async function sharedFindItems(words: string, most: number): Promise<LogMapItem[]> {
  const reply = await ownerRequest<LogMapItem[]>(db(), "memoryFind", { words, most });
  return reply?.ok ? reply.value : findItems(db(), words, most);
}

export const LOG_MAP_DEPS: LogMapDeps = { read: (ask) => logMapOf(db(), plainAsk(ask)), shared: sharedLogMap, thread: (ask) => personThreadOf(db(), ask), face: (ask) => savedFaceOf(db(), ask), kit: () => kitDist(), serve: (dist, feed) => serveKit(dist, feed), avatar: (hash) => readBlobBytes(db(), hash), relate: (ask) => relateMachine(ask), search: (query) => searchConversations(query), memories: (words) => memoriesFor(words), handle: () => db() };

export const logMapCsp = (): AppCsp => ({ connectDomains: [], resourceDomains: [] });

const PICTURE = /"data:image\/[^"]+"/g;

export function packedPictures(json: string, budget: number, firstOf: string = ""): string {
  const uses = new Map<string, number>();
  for (const found of json.match(PICTURE) ?? []) uses.set(found, (uses.get(found) ?? 0) + 1);
  const first = new Set(firstOf.match(PICTURE) ?? []);
  const rank = (picture: string) => (first.has(picture) ? 0 : picture.startsWith('"data:image/svg') ? 1 : 2);
  const order = [...uses.keys()].sort((a, b) => rank(a) - rank(b) || (uses.get(b) ?? 0) - (uses.get(a) ?? 0) || a.length - b.length);
  const kept: string[] = [];
  const index = new Map<string, number>();
  let left = budget - gzipSync(Buffer.from(json.replace(PICTURE, '""'))).toString("base64").length;
  for (const picture of order) {
    if (picture.length > left) continue;
    index.set(picture, kept.length);
    kept.push(picture.slice(1, -1));
    left -= picture.length;
  }
  const body = json.replace(PICTURE, (picture) => (index.has(picture) ? `"@picture:${index.get(picture)}"` : '""'));
  return `${body.slice(0, -1)}${body.length > 2 ? "," : ""}"pictures":${JSON.stringify(kept)}}`;
}

function packViewData(payload: Record<string, unknown>, inlineJson: boolean): { data?: Record<string, unknown>; dataGz?: string } {
  if (inlineJson) return { data: payload };
  const json = JSON.stringify(payload);
  let gz = json.length > LOG_MAP_MAX_DATA_GZ * 4 ? "" : gzipSync(Buffer.from(json)).toString("base64");
  if (!gz || gz.length > LOG_MAP_MAX_DATA_GZ) {
    const items = ((payload.map as { items?: { key?: string }[] } | undefined)?.items ?? []).filter((item) => /^(ctx|route)/.test(String(item.key ?? "")));
    gz = gzipSync(Buffer.from(packedPictures(json, LOG_MAP_MAX_DATA_GZ, JSON.stringify(items)))).toString("base64");
  }
  return { dataGz: gz };
}

let warmed = false;

export function warmLogMap(deps: LogMapDeps = LOG_MAP_DEPS): void {
  if (warmed || !deps.kit()) return;
  warmed = true;
  setTimeout(() => {
    void loadLogMapServer().then((server) => server.logMapHtml()).catch(() => {});
  }, LOG_MAP_WARM_MS);
}

export function logMapTool(): LogMapToolDefinition {
  warmLogMap();
  return {
    name: LOG_MAP_TOOL,
    title: "log Map",
    description: [
      "The first way in for people, chats, memories, relationships and the network: draw the log map in the chat, everything log remembers (notes, facts about people, pictures and files) as regions to zoom into, a card for each item. Show people here, not as text.",
      "Pass find to drive the map: every memory stays on it, the ones that match gather in the middle under a crumb with the words, and the rest dims. Clearing the crumb sends them home. Matching reads both what log remembers and what was said in your chats (the conversation index in log.db), so a word said in a chat brings that chat onto the map. Pass query instead to keep only the memories that match. grouping only shapes the text version; the drawn map switches views itself.",
      "Pass person (and platform to pick one app) to open that person's chat instead of the map: the conversation as a thread with suggestions to pick. What the owner picks there comes to you as their next message; nothing is sent to the person.",
      "Every answer is two things together: the map (where things are) and a normalized context list in structuredContent.context and the text, for the chat to show beside it: one shape ({kind: person | room | fact | message | opportunity, title, text, who, where, platform, at, how, introducers, source}) for every platform and source. Pass search for every conversation about something: the hits are drawn and listed.",
      "Every map carries the Relate graph's context for the people on it: the steps of each relationship with the messages behind them, the rooms you share, who could introduce you and their current facts with the line each came from. Pass from relationships with person, to, room, server or a read-only cypher query to draw that subgraph instead (or nothing, for the whole network by state).",
      `It reads log.db only and sends nothing; the map stays open and picks up new memories itself. It is drawn by log's own map app; on hosts that can't draw, the regions come back as text.`,
      'Example: {"find":"invoice"}, {"query":"invoice"}, {"person":"Sam","platform":"discord"}, {"from":"relationships","room":"Agent Builders"} or {"from":"relationships","cypher":"MATCH p = (i:Identity)-[:SAID]->(r:Room) RETURN p LIMIT 10"}',
      guideLine("ui"),
      rulesLine(LOG_MAP_TOOL),
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        previews: { type: "boolean", description: "Fetch Open Graph previews for public HTTPS links in a person thread or matching map results. Sends requests to the linked sites; off by default." },
        grouping: { type: "string", enum: [...LOG_MAP_GROUPINGS], description: "How to group the text version (default topics)" },
        find: { type: "string", maxLength: LOG_MAP_LIMITS.query, description: "Words to look for on the whole map (memories and what was said in chats): the matches gather together and the rest dims" },
        search: { type: "string", maxLength: LOG_MAP_LIMITS.query, description: "Every conversation you have had about this: log's search (keyword, meaning and the Relate relationship retriever) draws its hits on the map with the matching memories, and the context list beside it names each conversation, who was in it, how you know them and what is open" },
        query: { type: "string", maxLength: LOG_MAP_LIMITS.query, description: "Words to look for; only matching memories and chats are drawn" },
        from: { type: "string", enum: ["memories", "waiting", "relationships"], description: "What the map carries: memories (default: notes, facts, pictures and files), waiting (the chats whose last message is theirs, not yours, each one opening its own thread) or relationships (from the Relate graph: the person, room, server or Cypher query given, or your whole network by state with none)" },
        person: { type: "string", maxLength: LOG_MAP_LIMITS.person, description: "A person's name or handle: opens the chat with them instead of the map; with from relationships, the steps of your relationship with them" },
        to: { type: "string", maxLength: LOG_MAP_LIMITS.person, description: "The way to this person: who can introduce you, then them, each with their context and how each talk goes" },
        room: { type: "string", maxLength: LOG_MAP_LIMITS.person, description: "Relationships: a room or channel by name, drawn with the people in it" },
        server: { type: "string", maxLength: LOG_MAP_LIMITS.person, description: "Relationships: a server or workspace by name, drawn with its rooms and people" },
        cypher: { type: "string", maxLength: RELATE_CYPHER_MAX, description: `Relationships: a read-only Cypher query on the Relate graph; the nodes and relationships it returns are drawn (writes refused, ${MACHINE_LIMITS.cypherRows} rows at most)` },
        platform: { type: "string", maxLength: LOG_MAP_LIMITS.person, description: "With person: the app to open their chat on (default the one they last wrote on)" },
        limit: { type: "number", minimum: 1, maximum: LOG_MAP_LIMITS.maxItems, description: `How many memories to draw, newest first (default ${LOG_MAP_LIMITS.items})` },
      },
      additionalProperties: false,
    },
    outputSchema: { ...LOG_MAP_OUTPUT_SCHEMA } as ObjectSchema,
    annotations: { title: "log Map", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  };
}

const THREAD_TEXT_LINES = 30;

const line = (value: unknown, max: number): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

export function groupingOf(value: unknown): LogMapGrouping {
  return LOG_MAP_GROUPINGS.find((grouping) => grouping === value) ?? "topics";
}

export function logMapSummary(map: LogMap, grouping: LogMapGrouping): Record<string, unknown> {
  return { grouping, shown: map.counts.shown, total: map.counts.total, notes: map.counts.notes, facts: map.counts.facts, media: map.counts.media, ...(map.counts.posts !== undefined ? { posts: map.counts.posts } : {}), regions: regionsOf(map.items, grouping, 8).map((region) => ({ title: region.title, count: region.count })) };
}

let kept: { key: string; at: number; map: unknown } | null = null;
let keptRead: { key: string; at: number; map: LogMap; found: LogMap | null } | null = null;
let mapAsk: LogMapAskIn = { query: null, limit: null };
let keptKit: { rev: string; map: ReturnType<typeof kitMapOf> } | null = null;
let keptRelate: { key: string; at: number; contexts: RelateContext[] } | null = null;

export const RELATE_CYPHER_MAX = 2000;

export async function relateContextOf(people: readonly string[], deps: LogMapDeps): Promise<RelateContext[]> {
  const key = people.join("|");
  if (!key) return [];
  if (keptRelate && keptRelate.key === key && Date.now() - keptRelate.at < LOG_MAP_KEEP_MS) return keptRelate.contexts;
  const answers = await Promise.all(people.map((person) => deps.relate({ person, view: "person" }).catch(() => null)));
  const contexts: RelateContext[] = people.flatMap((person, i) => {
    const answer = answers[i];
    return answer?.ok ? [{ about: person, block: answer.block }] : [];
  });
  keptRelate = { key, at: Date.now(), contexts };
  return contexts;
}

const gatherDepsOf = (deps: LogMapDeps): GatherDeps => ({
  relate: async (person) => {
    const answer = await deps.relate({ person, view: "person" });
    return answer.ok ? { about: person, block: answer.block } : null;
  },
  memories: deps.memories,
});

export async function contextFor(deps: LogMapDeps, words: string | null, people: readonly string[], contexts: readonly RelateContext[], map: LogMap | null): Promise<ContextItem[]> {
  let handle: Database | null = null;
  try {
    handle = deps.handle();
  } catch {
    handle = null;
  }
  const gathered = await gatherContext(handle, { words, people }, gatherDepsOf(deps), contexts);
  const fromMap = map ? contextListOf([], map) : [];
  const seen = new Set(gathered.items.map(contextKey));
  return [...gathered.items, ...fromMap.filter((i) => !seen.has(contextKey(i)))];
}

const relateLine = (contexts: readonly RelateContext[]): string => (contexts.length ? `\nRelate context: ${contexts.map((c) => c.block.summary ?? c.about).join(" ")}` : "");

const askKey = (ask: LogMapAskIn): string => `${ask.from ?? 'memories'}|${ask.query ?? ''}|${ask.find ?? ''}|${ask.limit ?? ''}`;

const EMPTY_COUNTS = { notes: 0, facts: 0, media: 0, people: 0, shown: 0, total: 0 };

export function feedOf(deps: LogMapDeps): Partial<KitFeed> {
  return {
    read: () => {
      const key = askKey(mapAsk);
      if (kept && kept.key === key && (mapAsk.from === "relationships" || Date.now() - kept.at < LOG_MAP_KEEP_MS)) return kept.map;
      kept = { key, at: Date.now(), map: kitMapOf(withRelate(deps.read(mapAsk), keptRelate?.contexts ?? []), KIT_LOOKS) };
      return kept.map;
    },
    thread: (ask) => {
      const thread = deps.thread(ask);
      return thread ? kitThreadOf(thread, KIT_LOOKS) : null;
    },
    avatar: deps.avatar,
  };
}

export function threadText(thread: PersonThread): string {
  const lines = thread.lines.slice(-THREAD_TEXT_LINES).map((each) => `${each.mine ? "You" : (each.who ?? thread.person)}: ${each.text}`);
  return [`Your chat with ${thread.person} on ${thread.app}: ${thread.total} messages, the newest ${lines.length} below.`, ...lines].join("\n");
}

async function enrichLinks(links: ThreadLink[]): Promise<void> {
  const hrefs = [...new Set(links.map((link) => link.href))].slice(0, 8);
  const metadata = new Map(await Promise.all(hrefs.map(async (href) => [href, await threadOpenGraph(href)] as const)));
  let images = 0;
  for (const link of links) {
    const preview = metadata.get(link.href);
    if (!preview) continue;
    const { image, ...text } = preview;
    link.preview = { ...text, ...(image && images++ < 2 ? { image } : {}) };
  }
}

const SHOWN_AROUND = "They are drawn in the chat with what's around them. Say what stands out in a sentence or two; send nothing to anyone unless the owner asks.";
const SHOWN_CARDS = "These are drawn in the chat as cards. Say what stands out in a sentence or two, not the cards again.";
const CONTEXT_HEADINGS: Readonly<Record<string, string>> = { person: "People", room: "Rooms", fact: "What log knows", message: "What was said", opportunity: "Worth picking up", memory: "Memories" };

async function drawnRows(text: string, summary: Record<string, unknown>, title: string, cards: Record<string, unknown>[], places: Record<string, KitRecipePlace> = {}): Promise<CallToolResult | null> {
  if (!cards.length) return null;
  const drawn = await runKitCards({ title, cards: cards.slice(0, KIT_CARDS_LIMITS.cards) }, true, KIT_CARDS_DEPS, places);
  if (!drawn._meta) return null;
  const { start } = drawn._meta[REPORT_VIEW_META_KEY] as { start?: MapStart };
  const told = `${text}\n${SHOWN_CARDS}`;
  return { content: [{ type: "text", text: start ? await withRepliesAsk(told, start) : told }], structuredContent: { ...summary, drawn: true, view: drawn.structuredContent?.view }, _meta: drawn._meta };
}

function contextCards(about: string, context: readonly ContextItem[]): Record<string, unknown>[] {
  return Object.entries(CONTEXT_HEADINGS).flatMap(([kind, heading]) => {
    const rows = context.filter((item) => item.kind === kind).slice(0, KIT_CARDS_LIMITS.rows).map((item) => ({ title: item.title, detail: item.text, ...(item.who ? { lead: { kind: "person", name: item.who, ...(item.platform ? { platform: item.platform } : {}) } } : {}) }));
    return rows.length ? [{ id: `context:${kind}`, family: "note", head: { title: heading, subtitle: [about] }, parts: [{ kind: "rows", rows }] }] : [];
  });
}

function itemCards(items: readonly LogMapItem[], stored: KitRecipePlace["stored"]): { cards: Record<string, unknown>[]; places: Record<string, KitRecipePlace> } {
  const places: Record<string, KitRecipePlace> = {};
  const seen = new Set<string>();
  const cards = items.flatMap((item) => {
    const place = item.chat ? { platform: item.chat.platform, conversationId: item.chat.conversationId, stored } : null;
    const key = place ? `${place.platform}:${place.conversationId}` : item.id;
    if (seen.has(key) || seen.size >= KIT_CARDS_LIMITS.cards) return [];
    seen.add(key);
    if (place) places[item.id] = place;
    const who = item.person ? { kind: "person", name: item.person, ...(place ? { platform: place.platform } : {}) } : place ? { kind: "app", platform: place.platform } : null;
    const rows = item.lines.map((each) => ({ title: each.mine ? "You" : (each.who ?? item.person ?? "Someone"), detail: each.text }));
    return [{ id: item.id, family: "note", head: { title: item.title, subtitle: [item.app], ...(who ? { lead: who } : {}) }, parts: [rows.length ? { kind: "rows", rows } : { kind: "text", markdown: item.preview || item.body }] }];
  });
  return { cards, places };
}

async function runPersonThread(person: string, platform: string | null, ui: boolean, deps: LogMapDeps, previews: boolean, inlineJson: boolean): Promise<CallToolResult> {
  const thread = deps.thread({ person, platform });
  if (!thread) return { content: [{ type: "text", text: `log holds no chat with "${person}"${platform ? ` on ${platform}` : ""}. Try their handle, or leave platform out.` }], structuredContent: { drawn: false, error: "noChatWithPerson" }, isError: true };
  const contexts = await relateContextOf([thread.person], deps);
  const relate = contexts[0] ? machineText(contexts[0].block) : null;
  const summary = { person: thread.person, app: thread.app, messages: thread.total, lines: thread.lines.slice(-THREAD_TEXT_LINES).map((each) => ({ who: each.mine ? "You" : (each.who ?? thread.person), text: each.text, ...(each.at ? { at: each.at } : {}) })), ...(relate ? { relate } : {}) };
  const dist = ui ? deps.kit() : null;
  const context = await contextFor(deps, null, [thread.person], contexts, null);
  const listed = contextText(context);
  const told = `${threadText(thread)}${listed ? `\n\n${listed}` : ""}`;
  if (!dist) {
    const drawn = ui ? ((await drawnAround(`${told}\n${SHOWN_AROUND}`, { ...summary, context }, { person, platform: platform ?? undefined })) ?? (await drawnAround(`${told}\n${SHOWN_AROUND}`, { ...summary, context }, { chat: `${thread.platform}:${thread.conversationId}` }))) : null;
    return drawn ?? { content: [{ type: "text", text: told }], structuredContent: { ...summary, context, drawn: false } };
  }
  const origin = deps.serve(dist, feedOf(deps));
  const url = kitThreadUrl(origin, { person: thread.person, platform: thread.platform }, thread.rev);
  const kit = kitThreadOf(thread, KIT_LOOKS);
  if (previews) await enrichLinks(Object.values(kit.links ?? {}).reverse().flat());
  const visible = thread.lines.filter((each) => each.mine || each.who);
  const attached = threadMedia(db(), visible.flatMap((each) => each.messageKey ? [each.messageKey] : []).reverse());
  kit.media = Object.fromEntries(visible.flatMap((each, index) => each.messageKey && attached.has(each.messageKey) ? [[index, attached.get(each.messageKey)!]] : []));
  const view: LogMapView = { url, rev: `thread:${thread.rev}`, look: glassCardsRules(), ask: { person: thread.person, platform }, search: new URL(url).search, ...packViewData({ thread: withPicturesInline(kit, deps.avatar) }, inlineJson) };
  if (contexts[0]) kit.suggestions.push({ id: "relate", title: `Where you are with ${thread.person}`, subtitle: contexts[0].block.summary?.slice(0, LOG_MAP_LIMITS.preview) ?? "", ask: `Show me where I am with ${thread.person} on the log map, with the messages behind each step.` });
  return { content: [{ type: "text", text: `${threadText(thread)}${listed ? `\n\n${listed}` : ""}\nThe chat is shown to the person as a thread with suggestions to pick. Say what stands out in a sentence or two; send nothing to ${thread.person} unless the owner asks.` }], structuredContent: { ...summary, context, drawn: true }, _meta: { [REPORT_VIEW_META_KEY]: view } };
}

function relateAskOf(given: Record<string, unknown>): MachineAsk {
  const platform = line(given.platform, LOG_MAP_LIMITS.person);
  const count = (name: string) => (typeof given[name] === "number" && Number.isFinite(given[name] as number) && (given[name] as number) >= 0 ? Math.floor(given[name] as number) : undefined);
  const pick = (name: string, max: number = LOG_MAP_LIMITS.person) => line(given[name], max) ?? undefined;
  const limit = count("limit");
  const cursor = count("cursor");
  return {
    ...(pick("person") ? { person: pick("person") } : {}),
    ...(pick("to") ? { to: pick("to") } : {}),
    ...(pick("room") ? { room: pick("room") } : {}),
    ...(pick("server") ? { server: pick("server") } : {}),
    ...(pick("cypher", RELATE_CYPHER_MAX) ? { cypher: pick("cypher", RELATE_CYPHER_MAX) } : {}),
    ...(platform && (MACHINE_PLATFORMS as readonly string[]).includes(platform) ? { platform: platform as MachinePlatform } : {}),
    ...(pick("state") ? { state: pick("state") } : {}),
    ...(cursor !== undefined ? { cursor } : {}),
    ...(given.quiet === true ? { quiet: true } : {}),
    ...(limit ? { limit: Math.min(limit, MACHINE_LIMITS.people) } : {}),
  };
}

const aboutOf = (ask: MachineAsk): string => (ask.cypher ? "the query" : ask.room ?? ask.server ?? ask.to ?? ask.person ?? "your network");

export async function runRelationships(given: Record<string, unknown>, ui: boolean, deps: LogMapDeps = LOG_MAP_DEPS, inlineData = true): Promise<CallToolResult> {
  const ask = relateAskOf(given);
  const answer = await deps.relate(ask);
  if (!answer.ok) return { isError: true, content: [{ type: "text", text: `${answer.code}: ${answer.problem}` }], structuredContent: { drawn: false, error: answer.code } };
  const map = withRelate({ items: [], counts: { ...EMPTY_COUNTS }, query: null, rev: `relate:${answer.throughSeq}`, builtAt: new Date().toISOString() }, [{ about: aboutOf(ask), block: answer.block }]);
  const context = await contextFor(deps, null, ask.person ? [ask.person] : ask.to ? [ask.to] : [], [{ about: aboutOf(ask), block: answer.block }], null);
  const summary = { ...logMapSummary(map, "topics"), relate: answer.block.summary ?? "", throughSeq: answer.throughSeq, context };
  const dist = ui && map.items.length ? deps.kit() : null;
  if (!dist) {
    const told = `${answer.text}\n\n${contextText(context)}`;
    const who = ask.to ?? ask.person;
    const around = ui && who ? await drawnAround(`${told}\n${SHOWN_AROUND}`, summary, { person: who, platform: ask.platform }) : null;
    const drawn = around ?? (ui ? await drawnRows(told, summary, `Around ${aboutOf(ask)}`, contextCards(aboutOf(ask), context)) : null);
    return drawn ?? { content: [{ type: "text", text: told }], structuredContent: { ...summary, drawn: false } };
  }
  mapAsk = { query: JSON.stringify(ask), limit: null, from: "relationships" };
  const routes = ask.to ? await routesOf([ask.to]) : [];
  const kit = routes.length ? onlyRoutes(withRouteCards(withContextCards(kitMapOf(map, KIT_LOOKS), context), routes)) : kitMapOf(map, KIT_LOOKS);
  kept = { key: askKey(mapAsk), at: Date.now(), map: kit };
  const origin = deps.serve(dist, feedOf(deps));
  const url = kitMapUrl(origin, map.rev, null);
  const view: LogMapView = { url, rev: `${map.rev}:${kept.key}`, look: glassCardsRules(), ask: { from: "relationships", ...ask }, search: new URL(url).search, ...packViewData({ map: withPicturesInline(routes.length ? withDressedCards(kit) : kit, deps.avatar) }, inlineData) };
  return { content: [{ type: "text", text: `${answer.text}\n\n${contextText(context)}\nThis is drawn in the log Map: each step's card quotes the messages behind it, and the current facts sit beside them. Say what stands out in a sentence or two.` }], structuredContent: { ...summary, drawn: true }, _meta: { [REPORT_VIEW_META_KEY]: view } };
}

function transcriptLookup(deps: LogMapDeps): (name: string) => string | null {
  let handle: Database | null = null
  try {
    handle = deps.handle()
  } catch {
    handle = null
  }
  if (!handle) return () => null
  const ask = handle.prepare("SELECT MIN(t.text) AS text, COUNT(DISTINCT l.audioHash) AS n FROM transcriptLinks l JOIN transcripts t ON t.audioHash = l.audioHash WHERE l.linkKey LIKE ? ESCAPE '\\'")
  return (name) => {
    try {
      const found = ask.get(`%:${name.replace(/[\\%_]/g, (c) => `\\${c}`)}`) as { text: string | null; n: number } | null
      return found && found.n === 1 ? found.text : null
    } catch {
      return null
    }
  }
}

let dressDeps: { version: string; deps: ReturnType<typeof rememberedCardDeps> } | null = null;

export function withDressedCards<T extends { items: { logCard?: Record<string, unknown> }[] }>(map: T): T {
  if (!map.items.some((item) => item.logCard)) return map;
  const version = fingerprintOf(db(), PEOPLE_FINGERPRINT);
  if (!dressDeps || dressDeps.version !== version) dressDeps = { version, deps: rememberedCardDeps(KIT_CARDS_DEPS) };
  const deps = dressDeps.deps;
  return { ...map, items: map.items.map((item) => (item.logCard ? { ...item, logCard: { ...dressedCards([item.logCard as unknown as KitCard], deps)[0], ...(typeof item.logCard.h === "number" ? { h: item.logCard.h } : {}) } } : item)) };
}

const ROUTE_PEOPLE = 2;

export async function routesOf(people: readonly string[]): Promise<RouteCards[]> {
  const routes: RouteCards[] = [];
  for (const name of people.slice(0, ROUTE_PEOPLE)) {
    const cards = await wayCards(name, KIT_CARDS_DEPS.recipes).catch(() => []);
    if (cards.length) routes.push({ name: name.replace(/^@/, ""), cards });
  }
  return routes;
}

export async function runLogMap(input: unknown, ui: boolean, deps: LogMapDeps = LOG_MAP_DEPS, inlineData = true): Promise<CallToolResult> {
  const given = (input ?? {}) as Record<string, unknown>;
  if (given.from === "relationships" || line(given.room, LOG_MAP_LIMITS.person) || line(given.server, LOG_MAP_LIMITS.person) || line(given.cypher, RELATE_CYPHER_MAX) || line(given.to, LOG_MAP_LIMITS.person)) return runRelationships(given, ui, deps, inlineData);
  const person = line(given.person, LOG_MAP_LIMITS.person);
  if (person) return runPersonThread(person, line(given.platform, LOG_MAP_LIMITS.person), ui, deps, given.previews === true, inlineData);
  const grouping = groupingOf(given.grouping);
  const limit = typeof given.limit === "number" && Number.isFinite(given.limit) ? given.limit : null;
  const searched = line(given.search, LOG_MAP_LIMITS.query);
  const find = searched ?? line(given.find, LOG_MAP_LIMITS.query);
  const query = find ? null : line(given.query, LOG_MAP_LIMITS.query);
  const from = given.from === 'waiting' ? ('waiting' as const) : undefined;
  const readKey = `${askKey({ query, limit, from })}|${find ?? ""}`;
  const fresh = keptRead && keptRead.key === readKey && Date.now() - keptRead.at < LOG_MAP_KEEP_MS ? keptRead : null;
  let map: LogMap;
  let found: LogMap | null;
  if (fresh) {
    map = fresh.map;
    found = fresh.found;
  } else {
    [map, found] = await timed("logMap.read", () => Promise.all([deps.shared({ query, find, limit: find && !limit ? LOG_MAP_LIMITS.maxItems : limit, from }), find ? deps.shared({ query: find, limit, from }) : Promise.resolve(null)]), { from: from ?? "memories", find: Boolean(find) });
    keptRead = { key: readKey, at: Date.now(), map, found };
  }
  const hits = searched ? await timed("logMap.search", () => deps.search(searched).catch(() => null)) : null;
  if (hits) {
    map = withSearch(map, hits);
    found = withSearch(found ?? { ...map, items: [] }, hits);
  }
  const contexts = await timed("logMap.relate", (span) => {
    const people = contextPeopleOf(found ?? map);
    span.attrs.people = people.length;
    return relateContextOf(people, deps);
  });
  map = withRelate(map, contexts);
  const context: ContextItem[] = await timed("logMap.context", () => contextFor(deps, searched ?? find ?? query, contextPeopleOf(found ?? map), contexts, found ?? map));
  const summary = { ...logMapSummary(map, grouping), ...(find && found ? { find, found: logMapSummary(found, grouping) } : {}), ...(searched ? { search: searched, conversations: hits?.hits.length ?? 0 } : {}), ...(contexts.length ? { relate: contexts.map((c) => c.block.summary ?? c.about) } : {}), context };
  const listed = contextText(context);
  const dist = ui && map.counts.shown > 0 ? deps.kit() : null;
  const routes = dist && (find || searched) ? await routesOf([...new Set([find ?? searched ?? "", ...contexts.filter((each) => each.block.view === "person").map((each) => each.about)].filter(Boolean))]) : [];
  if (!dist) {
    const told = `${logMapText(found ?? map, grouping)}${relateLine(contexts)}${listed ? `\n\n${listed}` : ""}`;
    const plain = { content: [{ type: "text" as const, text: told }], structuredContent: { ...summary, drawn: false } };
    if (!ui || !map.counts.shown) return plain;
    const shown = from === "waiting" ? itemCards(map.items, "chat") : hits?.hits.length ? itemCards(searchItemsOf(hits), null) : null;
    if (shown) return (await drawnRows(told, summary, from === "waiting" ? "Chats waiting on a reply" : `Said about "${searched}"`, shown.cards, shown.places)) ?? plain;
    return drawnStart(`${told}\nThe log map is open in the chat${find ?? query ? ` on what matches "${find ?? query}"` : ""}. Say what stands out in a sentence or two, not the cards again.`, summary, { map: true, find: find ?? query, group: grouping });
  }
  mapAsk = { query, find, limit, from };
  const matched = find && found ? new Set(found.items.map((item) => item.id)) : null;
  const previews = given.previews === true && Boolean(find || query);
  const links: ThreadLink[] = [];
  const kitKey = previews ? null : map.rev;
  const kit = kitKey && keptKit?.rev === kitKey ? keptKit.map : timedSync("logMap.layout", () => kitMapOf(map, KIT_LOOKS, undefined, previews ? (item, id) => {
    if (!matched || matched.has(id)) links.push(...Object.values(item.richTurns ?? {}).flatMap((turn) => turn.links ?? []));
  } : undefined), { items: map.counts.shown });
  if (kitKey) keptKit = { rev: kitKey, map: kit };
  if (links.length) await timed("logMap.previews", () => enrichLinks(links), { links: links.length });
  kept = { key: askKey(mapAsk), at: Date.now(), map: kit };
  const origin = deps.serve(dist, feedOf(deps));
  const url = kitMapUrl(origin, map.rev, find);
  const view: LogMapView = { url, rev: find ? `${map.rev}:find:${find}` : map.rev, look: glassCardsRules(), ask: { ...(searched ? { search: searched } : find ? { find } : {}), ...(query ? { query } : {}), ...(limit ? { limit } : {}), ...(previews ? { previews: true } : {}), ...(from ? { from } : {}) }, search: new URL(url).search, ...timedSync("logMap.pack", () => packViewData({ map: timedSync("logMap.pictures", () => withPicturesInline(timedSync("logMap.cards", () => withDressedCards(withRouteCards(timedSync("logMap.contextCards", () => withContextCards(timedSync("logMap.voiceNotes", () => withVoiceNotes(kit, context, transcriptLookup(deps))), context)), routes))), deps.avatar)) }, inlineData), { inline: inlineData }) };
  const told = relateLine(contexts);
  const said = find && found ? `The log map is shown to the person with the ${found.counts.shown} ${found.counts.shown === 1 ? "item" : "items"} that match "${find}" gathered together and the rest dimmed. Say what they have in common in a sentence or two.` : map.counts.shown ? `The log map is shown to the person with ${map.counts.shown} of ${map.counts.total} items. Say what stands out in a sentence or two, not the counts again.` : "The log map is shown, and it is empty: log holds no notes, facts or described pictures yet.";
  return { content: [{ type: "text", text: `${said}${told}${listed ? `\n\n${listed}` : ""}` }], structuredContent: { ...summary, drawn: true }, _meta: { [REPORT_VIEW_META_KEY]: view } };
}

export async function readLogMapResource() {
  return { contents: [{ uri: logMapUri(), mimeType: MCP_APP_MIME_TYPE, text: await (await loadLogMapServer()).logMapHtml(), _meta: appResourceMeta(logMapCsp(), false, LOG_MAP_DESCRIPTION) }] };
}
