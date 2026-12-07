import { readFile } from "node:fs/promises";
import { analyzeResearch } from "../../research/analysis/index.ts";
import { normalizeExport } from "../../research/analysis/normalize.ts";
import { parseArgs, parserSpecOf, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

const usage = "Usage: log research analyze --topic <text> --from <YYYY-MM-DD> --to <YYYY-MM-DD> --input <file.json> [--input <file.json>]";
const input: CommandInput = { forms: [{
  words: ["analyze"], summary: "Rank saved Reddit and TikTok evidence by story", positionals: [],
  flags: [
    { name: "topic", kind: "string", required: true, description: "Research topic" },
    { name: "from", kind: "string", required: true, description: "First UTC day, inclusive" },
    { name: "to", kind: "string", required: true, description: "Last UTC day, inclusive" },
    { name: "input", kind: "list", required: true, whole: true, description: "Saved JSON path, repeat for each export" },
  ],
}] };

export const researchCommand: Command = {
  name: "research", platform: "any", effect: "read", usage, input,
  args: "analyze --topic <text> --from <day> --to <day> --input <file.json>",
  summary: "Rank saved Reddit and TikTok evidence offline",
  terminalOnly: "reads saved JSON files from paths on the local filesystem.",
  async run(context, argv) {
    if (argv[0] !== "analyze") return refuseInput("research", "Expected analyze", usage);
    const parsed = parseArgs(argv, parserSpecOf(input));
    if (!parsed.ok) return refuseInput("research analyze", parsed.error, usage);
    const { topic, from, to, input: paths } = parsed.values;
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
