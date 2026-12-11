import { createActor, fromPromise, setup, toPromise } from "xstate";
import { z } from "zod";
import { readResearchEvidence } from "../analysis/evidenceStore.ts";
import { normalizeExport } from "../analysis/normalize.ts";
import { discoverDiscussionTools, discussionWords, marketDiscussionPlan } from "./discussionDiscovery.ts";
import type { Evidence } from "../analysis/types.ts";
import { saveMarketInventory, searchMarketStore } from "./index.ts";
import type { MarketInventoryInput } from "./index.ts";

const localeCode = z.string().regex(/^[a-z]{2}$/);
const target = (max: number, fallback: number) => z.number().int().min(0).max(max).default(fallback);
const terms = z.array(z.string().trim().min(1).max(100)).min(1).max(15).optional();
const settings = z.object({
  communities: z.array(z.string().regex(/^[a-z0-9_]{2,30}$/i)).max(15).optional(),
  marketTerms: terms, workflowTerms: terms, productTerms: terms, redditQueries: terms, storeQueries: terms,
  institutionalTools: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    institution: z.string().trim().min(1).max(100),
    url: z.url({ protocol: /^https?$/ }),
    claim: z.string().trim().min(1).max(500),
  })).max(20).optional(),
}).strict();

export const marketRunInput = z.object({
  country: localeCode,
  sector: z.string().trim().min(1).max(100),
  language: localeCode.optional(),
  storeResults: target(90, 6),
  tiktokPosts: target(100, 8),
  redditPosts: target(100, 8),
  redditComments: z.number().int().min(1).max(50).default(10),
  discussionDays: z.number().int().min(1).max(365).default(30),
  shortlistLimit: z.number().int().min(1).max(3).default(2),
  tiktokAccount: z.string().trim().min(1).optional(),
  redditAccount: z.string().trim().min(1).optional(),
  live: z.boolean().optional(),
  marketConfig: z.string().transform(value => JSON.parse(value)).pipe(settings).optional(),
});

type Request = z.infer<typeof marketRunInput>;
type Collection = Awaited<ReturnType<typeof searchMarketStore>>;
type Source = MarketInventoryInput["coverage"][number]["source"];
type Item = MarketInventoryInput["items"][number];
type Result = { code: number; stdout?: string; stderr?: string; error?: string };
type Dependencies = {
  collectTiktok: (account: string, query: string, limit: number) => Promise<Result>;
  searchReddit: (account: string, query: string, limit: number) => Promise<Result>;
  readReddit: (account: string, url: string, limit: number) => Promise<Result>;
  listReddit?: (account: string, subreddit: string, days: number) => Promise<Result>;
  readSubreddit?: (account: string, subreddit: string, days: number) => Promise<Result>;
  progress: (line: string) => void;
  cancelled?: () => boolean;
  now?: () => Date;
};

const evidenceRef = z.object({ evidenceRef: z.uuid() });
const posts = z.object({ posts: z.array(z.object({
  id: z.string(), permalink: z.url({ protocol: /^https$/ }), title: z.string().nullish(),
})) });
const communityPosts = posts.extend({
  posts: z.array(posts.shape.posts.element.extend({
    title: z.string().nullish(), text: z.string().nullish(), created: z.union([z.string(), z.number()]).nullish(),
  })),
  stopped: z.string().nullable().optional(),
  complete: z.boolean().optional(),
});
const identity = (value: string) => value.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
export function resolveMarketPlan(request: Request) {
  const { country, marketConfig } = request;
  const sector = /^higher[\s-]*education$/i.test(request.sector) ? "higherEducation" : request.sector;
  const language = request.language ?? "en";
  const region = new Intl.DisplayNames([language], { type: "region" }).of(country.toUpperCase()) ?? country;
  const topic = sector === "higherEducation" ? "higher education" : sector;
  const defaults = marketDiscussionPlan(sector, region, language);
  const discussion = {
    ...defaults, queries: marketConfig?.redditQueries ?? defaults.queries,
    marketTerms: [...new Set([...defaults.marketTerms, ...(marketConfig?.marketTerms ?? [])])],
    workflowTerms: marketConfig?.workflowTerms ?? defaults.workflowTerms,
    productTerms: marketConfig?.productTerms ?? defaults.productTerms,
  };
  const communities = [...new Map((marketConfig?.communities ?? []).map(name => [name.toLowerCase(), name])).values()];
  return { country, sector, language, region, topic, discussion, communities,
    storeQueries: marketConfig?.storeQueries ?? [`${topic} app`, `${topic} ${region}`, topic],
    institutionalTools: marketConfig?.institutionalTools ?? [] };
}

function collectionFailure(result: Result, fallback: string): string {
  const lines = result.stderr?.split("\n").map(line => line.trim()).filter(Boolean) ?? [];
  const firstLine = lines.find(line => /\b(?:launchBudgetSpent|launchTooSoon|checkpoint|rateLimited|loggedOut)\b/i.test(line)) ?? lines[0];
  return firstLine ?? result.error ?? fallback;
}

export async function runMarketDiscovery(request: Request, deps: Dependencies) {
  const { country, storeResults, tiktokPosts, redditPosts, redditComments, redditAccount, tiktokAccount } = request;
  if ((tiktokPosts || redditPosts) && !request.live) throw Error("Run live collection with explicit live confirmation or set both social targets to zero");
  if (tiktokPosts && !tiktokAccount) throw Error("Supply a saved TikTok account for a nonzero TikTok target");
  if (redditPosts && !redditAccount) throw Error("Supply a saved Reddit account for a nonzero Reddit target");
  const { sector, language, region, topic, discussion: plan, storeQueries, communities: configuredCommunities, institutionalTools } = resolveMarketPlan(request);
  const socialQueries = [...plan.queries];
  const collectionTime = deps.now?.() ?? new Date();
  const toUtc = collectionTime.toISOString();
  const fromUtc = new Date(collectionTime.getTime() - request.discussionDays * 86400000).toISOString();
  const searches: Collection[] = [];
  const discussionRefs = new Set<string>();
  const discussionEvidence = new Map<string, { item: Evidence; ref: string }>();
  const socialCounts = { tiktok: 0, reddit: 0 };
  let redditStopped = false;
  const stoppedStores = new Set<string>();
  const items: Item[] = [];
  const coverage: MarketInventoryInput["coverage"] = [];
  const observe = (source: Source, query: string, status: MarketInventoryInput["coverage"][number]["status"], detail: string) =>
    coverage.push({ source, query, status, detail: detail.slice(0, 500) });
  const active = () => !deps.cancelled?.();
  const remember = (result: Result) => {
    if (!result.stdout) return;
    const parsed = evidenceRef.safeParse(JSON.parse(result.stdout));
    if (!parsed.success) return;
    const ref = parsed.data.evidenceRef;
    if (discussionRefs.has(ref)) return;
    discussionRefs.add(ref);
    const batch = readResearchEvidence(ref);
    for (const raw of batch.exports) {
      try {
        for (const item of normalizeExport(raw, ref).evidence) {
          if (!discussionEvidence.has(item.citationId)) discussionEvidence.set(item.citationId, { item, ref });
        }
      } catch {
        if (batch.collection.platform === "reddit" || batch.collection.platform === "tiktok") {
          observe(batch.collection.platform, batch.collection.query || topic, "partial", `Evidence ${ref} was retained and could not be normalized.`);
        }
      }
    }
    return batch.collection;
  };
  const wholeSubreddits = new Map<string, z.infer<typeof communityPosts>>();
  const wholeSubredditBudget = 5;
  let wholeSubredditDownloads = 0;
  const loadWholeSubreddit = async (account: string, community: string, keepEvidence: boolean): Promise<z.infer<typeof communityPosts> | null> => {
    const key = community.toLowerCase();
    const cached = wholeSubreddits.get(key);
    if (cached) return cached;
    if (!deps.readSubreddit) return null;
    if (wholeSubredditDownloads >= wholeSubredditBudget) {
      observe("reddit", `r/${community} full listing`, "unavailable", "Whole-subreddit download budget reached; the listing was not downloaded.");
      return null;
    }
    const result = await deps.readSubreddit(account, community, 365);
    if (result.code !== 0) {
      observe("reddit", `r/${community} full listing`, "stopped", collectionFailure(result, "Full subreddit download failed."));
      return null;
    }
    let found: z.infer<typeof communityPosts>;
    try {
      found = communityPosts.parse(JSON.parse(result.stdout ?? "{}"));
    } catch {
      observe("reddit", `r/${community} full listing`, "stopped", "Full subreddit download returned an unreadable listing.");
      return null;
    }
    if (found.stopped) {
      observe("reddit", `r/${community} full listing`, "stopped", `${found.posts.length} posts observed before the download stopped.`);
      return null;
    }
    wholeSubreddits.set(key, found);
    wholeSubredditDownloads += 1;
    if (keepEvidence) remember(result);
    observe("reddit", `r/${community} full listing`, found.complete ? "collected" : "partial",
      `${found.posts.length} posts downloaded through the direct-API engine (no browser), 365-day window.`);
    return found;
  };
  const discover = () => discoverDiscussionTools([...discussionEvidence.values()], plan, fromUtc, toUtc);
  const runStage = (source: Source, work: () => Promise<void>) => fromPromise(async () => {
    if (!active()) {
      observe(source, topic, "stopped", "Cancelled before collection.");
      return;
    }
    deps.progress(`Market Discovery: collecting ${source}`);
    try { await work(); }
    catch { observe(source, topic, "stopped", "Collector ended before returning a confirmed result. See the run trace."); }
  });
  const collectStore = (store: "appStore" | "googlePlay") => async () => {
    if (!storeResults) { observe(store, topic, "unavailable", "Target was zero."); return; }
    const seen = new Set<string>();
    const queries = [...new Set(storeQueries)];
    for (const [index, query] of queries.entries()) {
      if (!active() || seen.size >= storeResults) break;
      const remaining = storeResults - seen.size;
      const reserve = index === 0 && queries.length > 1 && remaining > 1 ? 1 : 0;
      const result = await searchMarketStore(store, query, Math.min(30, remaining - reserve), deps.progress, deps.cancelled, { country, language });
      searches.push(result);
      for (const listing of result.listings) seen.add(listing.appId);
      const success = ["ok", "empty"].includes(result.status);
      observe(store, query, success ? "partial" : "stopped", `${result.listings.length} listing hits, ${seen.size}/${storeResults} distinct for this storefront. ${result.stopReason}.`);
      if (!success) { stoppedStores.add(store); break; }
    }
  };
  const machine = setup({
    actors: {
      publicWeb: runStage("publicWeb", async () => {
        if (!institutionalTools.length) { observe("publicWeb", topic, "unavailable", "This run has no supplied institutional citations."); return; }
        for (const source of institutionalTools) {
          if (!active()) break;
          observe("publicWeb", source.name, "partial", `Retained supplied institutional citation at ${source.url}.`);
          const item = items.find(candidate => identity(candidate.name) === identity(source.name));
          const evidence = { kind: "institutionalUse" as const, institution: source.institution, url: source.url, claim: source.claim };
          if (item) item.evidence.push(evidence);
          else items.push({ name: source.name, kind: "institutionalPlatform", workflows: [], listings: [], evidence: [evidence] });
        }
      }),
      appStore: runStage("appStore", collectStore("appStore")),
      googlePlay: runStage("googlePlay", collectStore("googlePlay")),
      reddit: runStage("reddit", async () => {
        if (!redditPosts || !redditAccount) { observe("reddit", topic, "unavailable", "Target was zero."); return; }
        redditStopped = true;
        const seen = new Set<string>();
        const queries = [...new Set(socialQueries)];
        const communities = new Set<string>();
        const readThreads = async (rows: z.infer<typeof posts>["posts"], scope: string) => {
          for (const post of rows) {
            if (!active() || socialCounts.reddit >= redditPosts) break;
            if (seen.has(post.id)) continue;
            seen.add(post.id);
            const thread = await deps.readReddit(redditAccount, post.permalink, redditComments);
            const batch = remember(thread);
            socialCounts.reddit += batch?.threadsRead ?? 0;
            if (thread.code !== 0) {
              observe("reddit", scope, "stopped", collectionFailure(thread, batch?.stopped ?? "Thread read failed."));
              return false;
            }
          }
          observe("reddit", scope, "partial", `${seen.size} distinct candidates attempted, ${socialCounts.reddit}/${redditPosts} threads captured across queries.`);
          return true;
        };
        const listReddit = deps.listReddit;
        if (listReddit) for (const community of configuredCommunities) {
          if (!active() || socialCounts.reddit >= redditPosts) break;
          const label = `r/${community} workflow listing`;
          communities.add(community.toLowerCase());
          const listing = await listReddit(redditAccount, community, request.discussionDays);
          if (listing.code !== 0) { observe("reddit", label, "stopped", collectionFailure(listing, "Community listing failed.")); return; }
          const found = communityPosts.parse(JSON.parse(listing.stdout ?? "{}"));
          if (found.stopped) {
            observe("reddit", label, "stopped", `${found.posts.length} listing candidates observed. ${found.stopped}`);
            return;
          }
          const matches = (value: string, terms: string[]) =>
            terms.some(term => ` ${value} `.includes(` ${discussionWords(term)} `));
          const ranked = found.posts.flatMap(post => {
            const timestamp = typeof post.created === "number" ? post.created * 1000 : Date.parse(post.created ?? "");
            if (!Number.isFinite(timestamp) || timestamp < Date.parse(fromUtc) || timestamp > collectionTime.getTime()) return [];
            const text = discussionWords(`${post.title ?? ""} ${post.text ?? ""} ${new URL(post.permalink).pathname}`);
            const workflow = matches(text, plan.workflowTerms);
            const market = matches(text, plan.marketTerms);
            const product = matches(text, plan.productTerms);
            return workflow
              ? [{ post, priority: Number(market) * 2 + Number(product), timestamp }] : [];
          }).sort((a, b) => b.priority - a.priority || b.timestamp - a.timestamp);
          observe("reddit", label, found.complete ? "collected" : "partial",
            `${found.posts.length} listed posts; ${ranked.length} dated workflow candidates prioritized for full reads. The full thread still needs the country and workflow screen.`);
          if (!(await readThreads(ranked.slice(0, Math.ceil((redditPosts - 1) / configuredCommunities.length)).map(row => row.post), label))) return;
        }
        for (const query of queries) {
          if (!active() || socialCounts.reddit >= redditPosts) break;
          const scope = `Sitewide: ${query}`;
          const result = await deps.searchReddit(redditAccount, query, redditPosts);
          if (result.code !== 0) { observe("reddit", scope, "stopped", collectionFailure(result, "Search failed.")); return; }
          const results = posts.parse(JSON.parse(result.stdout ?? "{}")).posts;
          if (!(await readThreads(results, scope))) return;
          if ((deps.readSubreddit || deps.listReddit) && active() && socialCounts.reddit < redditPosts && communities.size < 2) {
            const community = discover().qualified.find(({ item }) =>
              item.platform === "reddit" && item.community && /^[a-z0-9_]{2,30}$/i.test(item.community) && !communities.has(item.community.toLowerCase()))?.item.community;
            if (community) {
              communities.add(community.toLowerCase());
              const label = `r/${community} listing after a qualifying discussion`;
              if (deps.readSubreddit) {
                const found = await loadWholeSubreddit(redditAccount, community, true);
                if (!found) return;
                observe("reddit", label, found.complete ? "collected" : "partial",
                  `${found.posts.length} posts in the whole 365-day listing; at most five selected for thread reads.`);
                if (!(await readThreads(found.posts.slice(0, 5), label))) return;
              } else {
                const listingDep = deps.listReddit;
                if (!listingDep) return;
                const listing = await listingDep(redditAccount, community, request.discussionDays);
                if (listing.code !== 0) { observe("reddit", label, "stopped", collectionFailure(listing, "Community listing failed.")); return; }
                const found = communityPosts.parse(JSON.parse(listing.stdout ?? "{}"));
                if (found.stopped) {
                  observe("reddit", label, "stopped", `${found.posts.length} listing candidates observed. ${found.stopped}`);
                  return;
                }
                observe("reddit", label, found.complete ? "collected" : "partial",
                  `${found.posts.length} listing candidates observed in the ${request.discussionDays}-day scope; at most five selected for thread reads.`);
                if (!(await readThreads(found.posts.slice(0, 5), label))) return;
              }
            }
          }
        }
        redditStopped = false;
      }),
    },
  }).createMachine({
    initial: "publicWeb",
    states: {
      publicWeb: { invoke: { src: "publicWeb", onDone: "reddit" } },
      appStore: { invoke: { src: "appStore", onDone: "googlePlay" } },
      googlePlay: { invoke: { src: "googlePlay", onDone: "done" } },
      reddit: { invoke: { src: "reddit", onDone: "appStore" } },
      done: { type: "final" },
    },
  });
  await toPromise(createActor(machine).start());
  deps.progress("Market Discovery: reconciling discovery and selecting the shortlist");
  const products = new Map<string, Item>();
  const listingIds = new Set<string>();
  for (const search of searches) for (const listing of search.listings) {
    if (!listing.title) continue;
    const key = `${search.store}:${listing.appId}`;
    if (listingIds.has(key)) continue;
    listingIds.add(key);
    const title = listing.title;
    const publisher = listing.developer ?? undefined;
    const productKey = JSON.stringify([identity(title), identity(publisher ?? "")]);
    const product = products.get(productKey) ?? { name: title, publisher, kind: "appCandidate", workflows: [], evidence: [], listings: [] };
    product.listings.push({ store: search.store, appId: listing.appId });
    products.set(productKey, product);
  }
  const { products: discussionProducts, qualified } = discover();
  const discussionPosts = qualified.flatMap(({ item, ref, productTerms, taskTermMatch }) =>
    item.url && (item.platform === "reddit" || item.platform === "tiktok") ? [{
      source: item.platform, url: item.url, evidenceRef: ref, postedUtc: item.date,
      excerpt: (item.title || item.text).slice(0, 280), productTerms: productTerms.slice(0, 100), taskTermMatch,
    }] : []).slice(0, 200);
  const combined = [...items, ...products.values()];
  const discussionOnly: Item[] = [];
  for (const candidate of discussionProducts) {
    const matches = combined.filter(item => discussionWords(item.name) === discussionWords(candidate.name));
    const existing = candidate.webUrl ? matches.find(item => item.webUrl === candidate.webUrl) :
      matches.find(item => item.kind === "institutionalPlatform") ?? (matches.length === 1 ? matches[0] : undefined);
    if (existing) {
      existing.workflows = [...new Set([...existing.workflows, ...candidate.workflows])].slice(0, 20);
      existing.evidence.push(...candidate.evidence);
    } else if (!matches.some(item => !item.publisher && identity(item.name) === identity(candidate.name))) {
      discussionOnly.push(candidate);
    }
  }
  const itemsToSave = [...items, ...discussionOnly, ...products.values()].slice(0, 200);
  const shortlist = [...new Map(itemsToSave.map(item => [discussionWords(item.name), item])).values()].slice(0, request.shortlistLimit);
  const namedCommunities = [...new Map([
    ...configuredCommunities,
    ...qualified.flatMap(({ item }) => item.platform === "reddit" && item.community ? [item.community] : []),
  ].filter(community => /^[a-z0-9_]{2,30}$/i.test(community))
    .map(community => [community.toLowerCase(), community])).values()];
  const redditSearchHits: NonNullable<MarketInventoryInput["redditSearchHits"]> = [];
  const discoverySearches = [...searches];
  const discoveryReddit = socialCounts.reddit;
  const addNamedEvidence = (item: Item, ref: string) => {
    const name = discussionWords(item.name);
    for (const { item: post, ref: sourceRef } of discussionEvidence.values()) {
      if (item.evidence.length >= 20) break;
      if (sourceRef !== ref || !post.url || !post.date || post.date < fromUtc || post.date > toUtc ||
          !` ${discussionWords(`${post.title ?? ""} ${post.text}`)} `.includes(` ${name} `) ||
          item.evidence.some(entry => entry.url === post.url)) continue;
      item.evidence.push({ kind: "discussion", url: post.url, evidenceRef: ref,
        claim: `The ${post.platform} result mentions ${item.name}. Country use requires corroboration.` });
    }
  };
  const recordNamed = (item: Item, result: Result) => {
    if (!result.stdout) return;
    let ref: z.infer<typeof evidenceRef>;
    try { ref = evidenceRef.parse(JSON.parse(result.stdout)); } catch { return; }
    const batch = remember(result);
    addNamedEvidence(item, ref.evidenceRef);
    return batch;
  };
  const namedStage = (source: Source, enabled: boolean, work: (item: Item, index: number) => Promise<boolean>) =>
    runStage(source, async () => {
      let eligible = enabled;
      for (const [index, item] of shortlist.entries()) {
        if (!active()) break;
        if (!eligible) {
          observe(source, `Named: ${item.name}`, "unavailable", "Source disabled or stopped earlier in this run.");
          continue;
        }
        deps.progress(`Market Discovery: researching ${item.name} on ${source}`);
        try { eligible = await work(item, index); }
        catch {
          observe(source, `Named: ${item.name}`, "stopped", "Collector ended before returning a confirmed result. See the run trace.");
          eligible = false;
        }
      }
    });
  const namedStore = (store: "appStore" | "googlePlay") => namedStage(store, Boolean(storeResults && !stoppedStores.has(store)), async item => {
    const search = await searchMarketStore(store, item.name, 5, deps.progress, deps.cancelled, { country, language });
    searches.push(search);
    const exact = search.listings.filter(row => row.title && discussionWords(row.title) === discussionWords(item.name));
    const claimed = new Set(itemsToSave.flatMap(candidate => candidate.listings.map(row => `${row.store}:${row.appId}`)));
    if (exact.length === 1 && item.publisher && exact[0].developer &&
        discussionWords(exact[0].developer) === discussionWords(item.publisher) &&
        !claimed.has(`${store}:${exact[0].appId}`)) item.listings.push({ store, appId: exact[0].appId });
    const ok = ["ok", "empty"].includes(search.status);
    observe(store, `Named: ${item.name}`, ok ? "partial" : "stopped",
      `${search.listings.length} results; ${exact.length} exact titles. Verify title and publisher before joining a listing. ${search.stopReason}.`);
    return ok;
  });
  const named = setup({ actors: {
    reddit: namedStage("reddit", Boolean(redditAccount && redditPosts && !redditStopped), async item => {
      const term = item.name.replace(/["\\]/g, " ").trim();
      const context = item.evidence.find(entry => entry.institution)?.institution ?? region;
      const queries = [{ query: `"${term}"`, scope: "sitewide" },
        { query: `${term} ${context}`, scope: "sitewideRelated" }];
      const candidates = new Map<string, z.infer<typeof posts>["posts"][number]>();
      for (const community of namedCommunities) {
        if (!active()) return false;
        if (!deps.readSubreddit) {
          queries.push({ query: `subreddit:${community} ${term}`, scope: `r/${community}` });
          continue;
        }
        const found = await loadWholeSubreddit(redditAccount!, community, true);
        if (!found) continue;
        const needle = discussionWords(term);
        const matches = found.posts.filter(post => needle && discussionWords(`${post.title ?? ""} ${post.text ?? ""}`).includes(needle));
        for (const row of matches.slice(0, 10)) {
          candidates.set(row.id, row);
          redditSearchHits.push({ tool: item.name, scope: `r/${community}`, query: term, postId: row.id, url: row.permalink,
            title: row.title?.slice(0, 280) ?? "" });
        }
        observe("reddit", `Named: ${item.name} (r/${community})`, matches.length ? "partial" : "collected",
          `${found.posts.length} posts in the whole subreddit listing; ${matches.length} mention ${item.name}.`);
      }
      for (const { query, scope } of queries) {
        if (!active()) return false;
        const label = `Named: ${item.name} (${scope})`;
        const search = await deps.searchReddit(redditAccount!, query, 2);
        if (search.code) { observe("reddit", label, "stopped", collectionFailure(search, "Named search failed.")); return false; }
        const rows = posts.parse(JSON.parse(search.stdout ?? "{}")).posts;
        for (const row of rows) {
          candidates.set(row.id, row);
          redditSearchHits.push({ tool: item.name, scope, query, postId: row.id, url: row.permalink,
            title: row.title?.slice(0, 280) ?? "" });
        }
        observe("reddit", label, "partial", `${rows.length} hits for ${query}. Search hits are retained for review.`);
      }
      for (const row of [...candidates.values()].slice(0, 2)) {
        if (!active()) break;
        const result = await deps.readReddit(redditAccount!, row.permalink, redditComments);
        const batch = recordNamed(item, result);
        socialCounts.reddit += batch?.threadsRead ?? 0;
        if (result.code) { observe("reddit", `Named: ${item.name}`, "stopped", collectionFailure(result, "Thread read failed.")); return false; }
      }
      return true;
    }),
    tiktok: namedStage("tiktok", Boolean(tiktokAccount && tiktokPosts), async (item, index) => {
      const count = Math.floor(tiktokPosts / shortlist.length) + Number(index < tiktokPosts % shortlist.length);
      if (!count) { observe("tiktok", `Named: ${item.name}`, "unavailable", "No videos allocated to this tool."); return true; }
      const query = [item.name, item.evidence.find(entry => entry.institution)?.institution ?? region].join(" ");
      const result = await deps.collectTiktok(tiktokAccount!, query, count);
      const batch = recordNamed(item, result);
      socialCounts.tiktok += batch?.collected ?? 0;
      observe("tiktok", `Named: ${item.name}`, result.code ? "stopped" : "partial",
        `${batch?.collected ?? 0}/${count} videos for ${query}. ${result.code ? collectionFailure(result, "Named search failed.") : batch?.discoveryStopped ?? ""}`);
      return result.code === 0;
    }),
    appStore: namedStore("appStore"),
    googlePlay: namedStore("googlePlay"),
  }}).createMachine({ initial: "reddit", states: {
    reddit: { invoke: { src: "reddit", onDone: "tiktok" } },
    tiktok: { invoke: { src: "tiktok", onDone: "appStore" } },
    appStore: { invoke: { src: "appStore", onDone: "googlePlay" } },
    googlePlay: { invoke: { src: "googlePlay", onDone: "done" } },
    done: { type: "final" },
  }});
  await toPromise(createActor(named).start());
  deps.progress("Market Discovery: saving the inventory and named follow-up coverage");
  const summary = `Discovery gathered ${products.size} storefront candidates, ${discussionProducts.length} Reddit tool leads, and ${discoveryReddit}/${redditPosts} Reddit threads. Named follow-up on ${shortlist.length} tools captured ${socialCounts.tiktok}/${tiktokPosts} TikTok videos and ${socialCounts.reddit - discoveryReddit} additional Reddit thread reads for ${topic} in ${region}.`;
  const inventory: MarketInventoryInput = {
    market: { country, sector, language }, summary, items: itemsToSave, coverage, shortlist: shortlist.map(item => item.name), redditSearchHits: redditSearchHits.slice(0, 750),
    searchRefs: searches.map(search => search.searchRef), discussionRefs: [...discussionRefs], discussionPosts,
    discussionScope: { fromUtc, toUtc, requestedDays: request.discussionDays, languages: plan.languages,
      productTerms: plan.productTerms, workflowTerms: plan.workflowTerms },
    gaps: ["Storefront hits and discussion mentions are leads. Verify product identity and country-specific use before drawing conclusions.",
      ...(combined.length + discussionOnly.length > 200 ? ["The inventory reached its 200-item limit. Source records remain available."] : []),
      ...(!institutionalTools.length ? ["No institutional citations supplied for this market."] : [])],
  };
  const saved = saveMarketInventory(JSON.stringify(inventory));
  return { ...saved, country, sector, language, targets: { storeResults, tiktokPosts, redditPosts }, collected: {
    appStore: new Set(discoverySearches.filter(search => search.store === "appStore").flatMap(search => search.listings.map(row => row.appId))).size,
    googlePlay: new Set(discoverySearches.filter(search => search.store === "googlePlay").flatMap(search => search.listings.map(row => row.appId))).size,
    ...socialCounts,
  }, cancelled: !active(), summary };
}
