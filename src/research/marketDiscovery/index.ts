import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { timed } from "../../observability/timing/index.ts";
import { getState, putState } from "../../storage/state/index.ts";
import { readResearchEvidence } from "../analysis/evidenceStore.ts";

export const defaultMarketStoreLimit = 15;

const text = z.string().trim().min(1).max(500);
const url = z.url({ protocol: /^https?$/ });
const storeSchema = z.enum(["appStore", "googlePlay"]);
const listingSchema = z.object({
  appId: text, title: text.nullable(), developer: text.nullable(), url, position: z.number().int().positive(),
  summary: z.string().max(280).nullish(),
});
const searchAnswerSchema = z.object({
  status: text, stopReason: text.optional(), data: z.array(listingSchema).optional(),
});
const inventorySchema = z.object({
  summary: z.string().trim().min(1).max(10000),
  items: z.array(z.object({
    name: text,
    publisher: text.optional(),
    kind: z.enum(["institutionalPlatform", "studentApp", "appCandidate", "webTool", "browserExtension"]),
    webUrl: url.optional(),
    workflows: z.array(text).max(20),
    listings: z.array(z.object({ store: storeSchema, appId: text })).max(20),
    evidence: z.array(z.object({
      kind: z.enum(["institutionalUse", "discussion", "publicSource"]),
      claim: text,
      url,
      institution: text.optional(),
      evidenceRef: z.uuid().optional(),
    }).refine(entry => entry.kind === "institutionalUse" ? !!entry.institution :
      entry.kind !== "discussion" || !!entry.evidenceRef)).max(30),
  }).refine(item => item.listings.length + item.evidence.length > 0)).max(200),
  coverage: z.array(z.object({
    source: z.enum(["publicWeb", "appStore", "googlePlay", "reddit", "tiktok"]),
    query: text,
    status: z.enum(["collected", "partial", "stopped", "unavailable"]),
    detail: text,
  })).min(1).max(500),
  searchRefs: z.array(z.uuid()).max(40),
  discussionRefs: z.array(z.uuid()).max(110).optional(),
  shortlist: z.array(text).max(3).optional(),
  redditSearchHits: z.array(z.object({
    tool: text, scope: text, query: text, postId: text, url, title: z.string().max(280),
  })).max(750).optional(),
  discussionPosts: z.array(z.object({
    source: z.enum(["reddit", "tiktok"]), url, excerpt: z.string().max(280), evidenceRef: z.uuid(),
    postedUtc: z.iso.datetime().optional(), productTerms: z.array(text).max(100).optional(), taskTermMatch: z.boolean().optional(),
  })).max(200).optional(),
  discussionScope: z.object({
    fromUtc: z.iso.datetime(), toUtc: z.iso.datetime(), requestedDays: z.number().int().positive(),
    languages: z.array(z.string()), productTerms: z.array(text), workflowTerms: z.array(text),
  }).optional(),
  market: z.object({ country: z.string().regex(/^[a-z]{2}$/), sector: text, language: z.string().regex(/^[a-z]{2}$/) }).optional(),
  gaps: z.array(text).max(50),
});

export type MarketInventoryInput = z.infer<typeof inventorySchema>;

const worker = fileURLToPath(new URL("../../../vendor/unistudentsAppResearch/store.js", import.meta.url));
const runWorker = promisify(execFile);

export async function searchMarketStore(
  store: z.infer<typeof storeSchema>, rawQuery: string, limit: number,
  progress: (line: string) => void, cancelled: (() => boolean) | undefined,
  locale: { country: string; language: string },
) {
  const query = text.parse(rawQuery);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 30) throw Error("Supply a result limit from 1 to 30");
  if (cancelled?.()) throw Error("The store search was cancelled");
  const { country, language } = locale;
  const request = { store, operation: "search", country, language, query, limit };
  progress(`Searching ${store} for ${query}`);
  const answer = await timed(`${store}.search`, async span => {
    const stop = new AbortController();
    const watch = setInterval(() => { if (cancelled?.()) stop.abort(); }, 500);
    try {
      const { stdout } = await runWorker(process.execPath, [worker, JSON.stringify(request)], {
        timeout: 50000, signal: stop.signal, maxBuffer: 1024 * 1024, windowsHide: true,
      });
      const result = searchAnswerSchema.parse(JSON.parse(stdout));
      span.attrs.code = result.status;
      return result;
    } catch (error) {
      const status = stop.signal.aborted ? "cancelled" : error instanceof z.ZodError || error instanceof SyntaxError
        ? "parserError" : (error as { killed?: boolean }).killed ? "timeout" : "workerError";
      span.attrs.code = status;
      return { status, data: [] };
    } finally {
      clearInterval(watch);
    }
  });
  const searchRef = randomUUID();
  const camelCase = (value: string) => value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
  const { status, data, ...details } = answer;
  const result = {
    searchRef, ...request, collectedAt: new Date().toISOString(), status: camelCase(status),
    stopReason: camelCase(("stopReason" in details ? details.stopReason : undefined) ?? status),
    listings: data ?? [],
  };
  putState("marketDiscovery", `search:${searchRef}`, result);
  progress(`${store} returned ${result.listings.length} listings (${result.stopReason})`);
  return result;
}

export function saveMarketInventory(inventory: string) {
  const parsed = inventorySchema.parse(JSON.parse(inventory));
  const searches = [...new Set(parsed.searchRefs)].map(ref => {
    const saved = getState<Awaited<ReturnType<typeof searchMarketStore>>>("marketDiscovery", `search:${ref}`);
    if (!saved) throw Error("A search reference was not found in this workspace");
    return saved.body;
  });
  const observed = new Map(searches.flatMap(search => search.listings.map(listing =>
    [`${search.store}:${listing.appId}`, { ...listing, store: search.store }] as const)));
  const claimed = new Set<string>();
  const productIds = new Set<string>();
  const evidenceRefs = new Set([...(parsed.discussionRefs ?? []), ...(parsed.discussionPosts ?? []).map(post => post.evidenceRef), ...parsed.items.flatMap(item => item.evidence.flatMap(entry =>
    entry.evidenceRef ? [entry.evidenceRef] : []))]);
  const items = parsed.items.map(item => {
    const identity = [item.name, item.publisher ?? ""].map(value => value.normalize("NFKC").toLowerCase().replace(/\s+/gu, " "));
    const productId = createHash("sha256").update(JSON.stringify(identity)).digest("hex");
    if (productIds.has(productId)) throw Error(`Product ${item.name} appears more than once in the inventory`);
    productIds.add(productId);
    const listings = item.listings.map(({ store, appId }) => {
      const key = `${store}:${appId}` as const;
      const listing = observed.get(key);
      if (!listing) throw Error(`Listing ${key} was not observed in the supplied search results`);
      if (claimed.has(key)) throw Error(`Listing ${key} appears more than once in the inventory`);
      claimed.add(key);
      return listing;
    });
    return { ...item, productId, listings };
  });
  for (const ref of evidenceRefs) {
    const { collection } = readResearchEvidence(ref);
    if (collection.platform !== "reddit" && collection.platform !== "tiktok") throw Error("Supply TikTok or Reddit discussion references");
  }
  const marketRef = randomUUID();
  const saved = { marketRef, savedAt: new Date().toISOString(), ...parsed, items, searches };
  putState("marketDiscovery", `inventory:${marketRef}`, saved);
  return { marketRef, itemCount: items.length, searchCount: searches.length };
}

export function readMarketInventory(ref: string) {
  const marketRef = z.uuid().parse(ref);
  const saved = getState("marketDiscovery", `inventory:${marketRef}`);
  if (!saved) throw Error("The market inventory was not found in this workspace");
  return saved.body;
}

export function readMarketInventoryPage(ref: string, offset: number) {
  const bytes = Buffer.from(JSON.stringify(readMarketInventory(ref)), "utf8");
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= bytes.length) throw Error("Supply an export offset within the snapshot");
  const end = Math.min(offset + 4096, bytes.length);
  return {
    marketRef: ref,
    encoding: "base64",
    offset,
    nextOffset: end < bytes.length ? end : null,
    totalBytes: bytes.length,
    chunk: bytes.subarray(offset, end).toString("base64"),
  };
}
