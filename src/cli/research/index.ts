import { readFile } from "node:fs/promises";
import { collectAppReviews } from "../../research/appReviews/index.ts";
import { analyzeResearch } from "../../research/analysis/index.ts";
import { normalizeExport } from "../../research/analysis/normalize.ts";
import { readResearchEvidence } from "../../research/analysis/evidenceStore.ts";
import type { Coverage } from "../../research/analysis/types.ts";
import { numberOf, parseArgs, parserSpecOf, refuseGated, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";
import { readCurrentInspect } from "../../browser/inspect/index.ts";
import { findTiktokAccount, tiktokGate } from "../../tiktok/account/session/index.ts";
import { defaultMarketStoreLimit, readMarketInventory, readMarketInventoryPage, saveMarketInventory, searchMarketStore } from "../../research/marketDiscovery/index.ts";
import { marketRunInput, resolveMarketPlan, runMarketDiscovery } from "../../research/marketDiscovery/run.ts";
import { inspectCommand } from "../inspect/index.ts";
import { redditReadCommand } from "../reddit/index.ts";
import { redditSearchCommand } from "../reddit/search.ts";
import { tiktokScrapeCommand } from "../tiktok/scrape.ts";

const usage = [
  "Usage: log research analyze --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --input <file.json> [--input <file.json>]",
  "       log research analyze evidence --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --evidenceRef <id> [--evidenceRef <id>] [--section <stories|coverage|evidence>] [--storyId <id>] [--offset <n>]",
  "       log research app reviews --topic <app> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --country <cc> --language <ll> [--appStoreId <id>] [--googlePlayId <id>]",
  "       log research market plan --country <cc> --sector <text> [--language <ll>] [--marketConfig <json>]",
  "       log research market run --country <cc> --sector <text> [--language <ll>] [--marketConfig <json>] [--discussionDays <n>] [--shortlistLimit <n>] [--storeResults <n>] [--tiktokPosts <n>] [--redditPosts <n>] [--redditComments <n>] [--tiktokAccount <name>] [--redditAccount <name>] [--live]",
  "       log research market search --store <appStore|googlePlay> --query <text> --country <cc> [--language <ll>] [--limit <n>]",
  "       log research market save --inventory <json>",
  "       log research market export --marketRef <id> [--offset <byte>]",
  "       log research market export full --marketRef <id>",
].join("\n");

const windowFlags = [
  { name: "topic", kind: "string", required: true, description: "Research topic" },
  { name: "from", kind: "string", required: true, description: "First UTC day, inclusive" },
  { name: "to", kind: "string", required: true, description: "Last UTC day, inclusive" },
] as const;
const marketCountry = { name: "country", kind: "string", required: true, pattern: "^[a-z]{2}$", description: "Two-letter market country" } as const;
const marketFlags = [
  marketCountry,
  { name: "sector", kind: "string", required: true, description: "Market sector, e.g. higherEducation" },
  { name: "language", kind: "string", pattern: "^[a-z]{2}$", description: "Two-letter storefront language, default en" },
  { name: "marketConfig", kind: "string", format: "jsonObject", description: "Optional local queries, terms, communities and institutional citations as JSON" },
] as const;

const input: CommandInput = { forms: [{
  words: ["analyze"], summary: "Rank saved Reddit and TikTok evidence by story", positionals: [],
  terminalOnly: "reads saved JSON files from paths on the local filesystem.",
  flags: [
    ...windowFlags,
    { name: "input", kind: "list", required: true, whole: true, description: "Saved JSON path, repeat for each export" },
  ],
}, {
  words: ["analyze", "evidence"], summary: "Analyze App Store, Google Play, Reddit and TikTok research evidence for a cited synthesis", positionals: [],
  flags: [
    ...windowFlags,
    { name: "evidenceRef", kind: "list", required: true, whole: true, description: "Workspace references from the researchBrief use case collectors, including partial results" },
    { name: "section", kind: "enum", values: ["stories", "coverage", "evidence"], description: "Ranked stories (default), observations, or the evidence within a story" },
    { name: "storyId", kind: "string", description: "Ranked story ID, required for the evidence section" },
    { name: "offset", kind: "integer", min: 0, description: "Use nextOffset to continue reading the current section" },
  ],
}, {
  words: ["app", "reviews"], summary: "Collect public App Store and Google Play reviews for a specific app", positionals: [],
  flags: [
    { ...windowFlags[0], description: "Verified app name used for the research brief" },
    { ...windowFlags[1], format: "date" },
    { ...windowFlags[2], format: "date" },
    { name: "country", kind: "string", required: true, pattern: "^[a-z]{2}$", description: "Two-letter lowercase storefront country" },
    { name: "language", kind: "string", required: true, pattern: "^[a-z]{2}$", description: "Two-letter lowercase language" },
    { name: "appStoreId", kind: "string", pattern: "^[1-9][0-9]*$", description: "Verified numeric ID from the app's App Store listing" },
    { name: "googlePlayId", kind: "string", pattern: "^[\\w-]+(?:\\.[\\w-]+)+$", description: "Verified Android package ID from the app's Google Play listing" },
  ],
  groups: [{ rule: "atLeastOne", names: ["appStoreId", "googlePlayId"] }],
}, {
  words: ["market", "plan"], summary: "Preview a country and sector discovery plan", positionals: [], flags: marketFlags,
}, {
  words: ["market", "run"], summary: "Run market discovery and save a cited inventory with collection coverage", positionals: [], liveEffect: "browser",
  flags: [
    ...marketFlags,
    { name: "discussionDays", kind: "integer", min: 1, max: 365, description: "Primary discussion window ending at run time, default 30 days in UTC" },
    { name: "shortlistLimit", kind: "integer", min: 1, max: 3, description: "Maximum named tools for cross-source follow-up, default 2" },
    { name: "storeResults", kind: "integer", min: 0, max: 90, description: "Target of distinct listings per store, default 6" },
    { name: "tiktokPosts", kind: "integer", min: 0, max: 100, description: "Target of distinct TikTok videos, default 8" },
    { name: "redditPosts", kind: "integer", min: 0, max: 100, description: "Target of distinct Reddit threads, default 8" },
    { name: "redditComments", kind: "integer", min: 1, max: 50, description: "Comment limit per Reddit thread, default 10" },
    { name: "tiktokAccount", kind: "string", description: "Saved TikTok account for a nonzero TikTok target" },
    { name: "redditAccount", kind: "string", description: "Saved Reddit account for a nonzero Reddit target" },
    { name: "live", kind: "boolean", live: true, description: "Authorize TikTok and Reddit browser collection" },
  ],
}, {
  words: ["market", "search"], summary: "Discover candidate apps by keyword in a selected storefront", positionals: [],
  flags: [
    { name: "store", kind: "enum", values: ["appStore", "googlePlay"], required: true, description: "Storefront to search" },
    { name: "query", kind: "string", required: true, description: "Search term in the market's language" },
    marketCountry,
    { name: "language", kind: "string", pattern: "^[a-z]{2}$", description: "Two-letter storefront language, default en" },
    { name: "limit", kind: "integer", min: 1, max: 30, description: "Result limit, defaults to 15" },
  ],
}, {
  words: ["market", "save"], summary: "Save a cited market inventory and coverage in the workspace", positionals: [],
  flags: [{ name: "inventory", kind: "string", required: true, description: "JSON inventory as described in the Market Discovery guide" }],
}, {
  words: ["market", "export"], summary: "Read a bounded page of a saved market inventory export", positionals: [],
  flags: [
    { name: "marketRef", kind: "string", required: true, description: "Workspace reference returned by market save" },
    { name: "offset", kind: "integer", min: 0, description: "Byte offset from nextOffset, defaults to 0" },
  ],
}, {
  words: ["market", "export", "full"], summary: "Export a saved market inventory as one JSON document", positionals: [],
  terminalOnly: "prints the complete JSON document for local redirection.",
  flags: [{ name: "marketRef", kind: "string", required: true, description: "Workspace reference returned by market save" }],
}] };

async function marketCommand(context: Parameters<Command["run"]>[0], form: string, values: Record<string, unknown>, limit?: number, offset?: number) {
  const { store, query, inventory, marketRef } = values;
  try {
    let result: unknown;
    if (form === "market plan") {
      const request = marketRunInput.parse(values);
      result = { ...resolveMarketPlan(request), discussionDays: request.discussionDays };
    } else if (form === "market run") result = await runMarketDiscovery(marketRunInput.parse(values), {
      progress: context.err,
      cancelled: context.cancelled,
      now: context.now,
      async collectTiktok(name, term, count) {
        const account = await findTiktokAccount(context.accounts, name);
        const gate = tiktokGate(account);
        if (!gate.ok) return refuseGated("research market run", gate, "accountNotUsable");
        if (!readCurrentInspect(undefined, account.accountName)) {
          const opened = await inspectCommand.run(context, ["start", "--account", account.accountName, "--detach", "--goal", "Collect TikTok market discussion"]);
          if (opened.code !== 0 || context.cancelled?.()) return opened;
        }
        return tiktokScrapeCommand.run(context, ["--account", account.accountName, "--query", term, "--mode", "broad",
          "--limit", String(count), "--pages", "10", "--live", "--evidence", "--json"]);
      },
      async searchReddit(account, term, count) {
        return redditSearchCommand.run(context, ["--account", account, "--query", term, "--limit", String(count), "--live", "--json"]);
      },
      async readReddit(account, url, count) {
        return redditReadCommand.run(context, ["post", "--account", account, "--url", url, "--limit", String(count), "--evidence", "--json"]);
      },
      async listReddit(account, subreddit, days) {
        return redditReadCommand.run(context, ["posts", "--account", account, "--subreddit", subreddit, "--days", String(days), "--json"]);
      },
      async readSubreddit(account, subreddit, days) {
        return redditReadCommand.run(context, ["posts", "--account", account, "--subreddit", subreddit, "--days", String(days), "--evidence", "--json"]);
      },
    });
    else if (form === "market search" && (store === "appStore" || store === "googlePlay") && typeof query === "string") {
      if (typeof values.country !== "string") throw Error("Supply a storefront country");
      const language = typeof values.language === "string" ? values.language : "en";
      result = await searchMarketStore(store, query, limit ?? defaultMarketStoreLimit, context.err, context.cancelled, { country: values.country, language });
    } else if (form === "market save" && typeof inventory === "string") result = saveMarketInventory(inventory);
    else if (form === "market export" && typeof marketRef === "string") result = readMarketInventoryPage(marketRef, offset ?? 0);
    else if (form === "market export full" && typeof marketRef === "string") result = readMarketInventory(marketRef);
    else throw Error("Supply a supported market command and its required inputs");
    return { code: 0, stdout: JSON.stringify(result) };
  } catch (error) {
    return refuseInput(form, error instanceof Error ? error.message : String(error), usage);
  }
}

function researchPage(
  topic: string, from: string, to: string, refs: string[], section: string, offset: number, storyId?: string,
) {
  const batches = [...new Set(refs)].map(ref => ({ ...readResearchEvidence(ref), ref }));
  const exports = batches.flatMap(({ exports, ref }) => exports.map(value => normalizeExport(value, ref)));
  const { stories, coverage, ...analysis } = analyzeResearch(topic, from, to, exports);
  const { observations, ...counts } = coverage;
  const excerpt = ({ text, title, links, entities, provenance, ...item }: (typeof stories)[number]["evidence"][number]) =>
    ({ ...item, title: title?.slice(0, 180), text: text.slice(0, 480), textTruncated: text.length > 480 });
  const story = stories.find(candidate => candidate.storyId === storyId);
  if (section === "evidence" && !story) throw Error("Supply a storyId returned by the stories section");
  const pages = section === "coverage" ? 10 : section === "evidence" ? 4 : 1;
  const collectionObservations: Coverage[] = batches.map(({ collection, ref }) => ({
    input: ref, platform: collection.platform, level: "items", count: collection.discovered ?? collection.collected,
    state: collection.complete ? (collection.collected || collection.discovered ? "observed" : "observedEmpty")
      : collection.collected || collection.discovered ? "partial" : "unavailable",
    reason: [collection.stopped, collection.discoveryStopped].filter(Boolean).join(" / "),
  }));
  const failures = batches.flatMap(({ collection, ref }) => (collection.failures ?? []).map(failure => ({
    input: ref, platform: collection.platform, ...failure,
  })));
  const allObservations = [...collectionObservations, ...observations];
  const summary = new Map<string, number>();
  for (const observation of allObservations) {
    const key = [observation.platform, observation.level, observation.state].join(".");
    summary.set(key, (summary.get(key) ?? 0) + 1);
  }
  const total = section === "coverage" ? Math.max(allObservations.length, failures.length) : section === "evidence" ? story!.evidence.length : stories.length;
  const end = offset + pages;
  return {
    ...analysis,
    coverage: {
      ...counts, redditThreadsRead: new Set(exports.flatMap(source => source.evidence.filter(item =>
        item.platform === "reddit" && item.kind === "post" && item.provenance.some(p => p.discovery === "thread"),
      ).map(item => item.citationId))).size,
      observationCounts: Object.fromEntries(summary),
      collections: section === "coverage" ? batches.slice(offset, end).map(({ collection: { failures, ...collection }, ref }) => ({ evidenceRef: ref, ...collection })) : undefined,
      observations: section === "coverage" ? allObservations.slice(offset, end) : undefined,
      failures: section === "coverage" ? failures.slice(offset, end) : undefined,
    },
    page: { section, offset, total, nextOffset: end < total ? end : null },
    stories: section === "stories" ? stories.slice(offset, end).map(({ evidence, ...ranked }) => ({
      ...ranked, evidenceCount: evidence.length,
      evidence: evidence.filter(item => ranked.representativeIds.includes(item.citationId)).map(excerpt),
    })) : undefined,
    evidence: section === "evidence" ? story!.evidence.slice(offset, end).map(excerpt) : undefined,
  };
}

export const researchCommand: Command = {
  name: "research", platform: "any", effect: "read", usage, input, longRunning: true,
  args: "analyze --topic <text> --from <day> --to <day> --input <file.json>",
  summary: "Gather app reviews and social evidence through the researchBrief workflow",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(input));
    if (!parsed.ok) return refuseInput("research", parsed.error, usage);
    if (parsed.positionals[0] === "market") {
      return marketCommand(context, parsed.positionals.join(" "), parsed.values, numberOf(parsed, "limit"), numberOf(parsed, "offset"));
    }
    const { topic, from, to, input: paths } = parsed.values;
    if (parsed.positionals.join(" ") === "app reviews") {
      const { country, language, appStoreId, googlePlayId } = parsed.values;
      if (typeof topic !== "string" || typeof from !== "string" || typeof to !== "string" ||
          typeof country !== "string" || typeof language !== "string") {
        return refuseInput("research app reviews", "Supply the app name, storefront, language and date window", usage);
      }
      try {
        const result = await collectAppReviews({
          topic, from, to, country, language,
          appStoreId: typeof appStoreId === "string" ? appStoreId : undefined,
          googlePlayId: typeof googlePlayId === "string" ? googlePlayId : undefined,
        }, context.err, context.cancelled);
        return { code: 0, stdout: JSON.stringify(result) };
      } catch (error) {
        return refuseInput("research app reviews", error instanceof Error ? error.message : String(error), usage);
      }
    }
    if (argv[0] !== "analyze") return refuseInput("research", "Expected analyze or app reviews", usage);
    if (parsed.positionals[1] === "evidence") {
      const { evidenceRef, section = "stories", storyId } = parsed.values;
      const offset = numberOf(parsed, "offset") ?? 0;
      if (parsed.positionals.length !== 2 || paths || typeof topic !== "string" || typeof from !== "string" || typeof to !== "string" ||
          !Array.isArray(evidenceRef) || !evidenceRef.length || evidenceRef.length > 100 ||
          !["stories", "coverage", "evidence"].includes(String(section)) || !Number.isSafeInteger(offset) || offset < 0) {
        return refuseInput("research analyze evidence", "Supply the topic, dates and 1–100 evidence references with valid paging inputs", usage);
      }
      try {
        return { code: 0, stdout: JSON.stringify(researchPage(topic, from, to, evidenceRef, String(section), offset, typeof storyId === "string" ? storyId : undefined)) };
      } catch (error) {
        return refuseInput("research analyze evidence", error instanceof Error ? error.message : String(error), usage);
      }
    }
    if (parsed.positionals.length !== 1 || typeof topic !== "string" || typeof from !== "string" || typeof to !== "string" || !Array.isArray(paths) || !paths.length) {
      return refuseInput("research analyze", "Supply the topic, dates and at least one saved input", usage);
    }
    try {
      context.err(`Reading ${paths.length} saved research exports`);
      const exports = await Promise.all(paths.map(async path => {
        try {
          return normalizeExport(JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, "")), path);
        } catch (error) {
          throw Error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }));
      context.err("Ranking and grouping saved evidence");
      return { code: 0, stdout: JSON.stringify(analyzeResearch(topic, from, to, exports), null, 2) };
    } catch (error) {
      return refuseInput("research analyze", error instanceof Error ? error.message : String(error), usage);
    }
  },
};
