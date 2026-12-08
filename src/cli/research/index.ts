import { readFile } from "node:fs/promises";
import { analyzeResearch } from "../../research/analysis/index.ts";
import { normalizeExport } from "../../research/analysis/normalize.ts";
import { readResearchEvidence } from "../../research/analysis/evidenceStore.ts";
import type { Coverage } from "../../research/analysis/types.ts";
import { numberOf, parseArgs, parserSpecOf, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

const usage = [
  "Usage: log research analyze --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --input <file.json> [--input <file.json>]",
  "       log research analyze evidence --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --evidenceRef <id> [--evidenceRef <id>] [--section <stories|coverage|evidence>] [--storyId <id>] [--offset <n>]",
].join("\n");

const windowFlags = [
  { name: "topic", kind: "string", required: true, description: "Research topic" },
  { name: "from", kind: "string", required: true, description: "First UTC day, inclusive" },
  { name: "to", kind: "string", required: true, description: "Last UTC day, inclusive" },
] as const;

const input: CommandInput = { forms: [{
  words: ["analyze"], summary: "Rank saved Reddit and TikTok evidence by story", positionals: [],
  terminalOnly: "reads saved JSON files from paths on the local filesystem.",
  flags: [
    ...windowFlags,
    { name: "input", kind: "list", required: true, whole: true, description: "Saved JSON path, repeat for each export" },
  ],
}, {
  words: ["analyze", "evidence"], summary: "Research, gather and analyze Reddit and TikTok evidence for a cited synthesis", positionals: [],
  flags: [
    ...windowFlags,
    { name: "evidenceRef", kind: "list", required: true, whole: true, description: "Workspace references from the researchBrief use case collectors, including partial results" },
    { name: "section", kind: "enum", values: ["stories", "coverage", "evidence"], description: "Ranked stories (default), observations, or the evidence within a story" },
    { name: "storyId", kind: "string", description: "Ranked story ID, required for the evidence section" },
    { name: "offset", kind: "integer", min: 0, description: "Use nextOffset to continue reading the current section" },
  ],
}] };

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
  name: "research", platform: "any", effect: "read", usage, input,
  args: "analyze --topic <text> --from <day> --to <day> --input <file.json>",
  summary: "Search Reddit and TikTok through the researchBrief workflow and rank collected evidence",
  async run(context, argv) {
    if (argv[0] !== "analyze") return refuseInput("research", "Expected analyze", usage);
    const parsed = parseArgs(argv, parserSpecOf(input));
    if (!parsed.ok) return refuseInput("research analyze", parsed.error, usage);
    const { topic, from, to, input: paths } = parsed.values;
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
