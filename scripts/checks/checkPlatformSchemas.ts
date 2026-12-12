import { PLATFORMS } from "../../src/cli/runner/helpers/platforms.ts";
import type { Platform } from "../../src/cli/runner/helpers/platforms.ts";
import { commandTools } from "../../src/mcp/server/helpers/toolsFromCommands.ts";
import { loadPlatformSchema, SchemaError } from "../../src/platformKit/schema/index.ts";
import type { PlatformSchema } from "../../src/platformKit/schema/index.ts";

export function coverageProblems(schema: PlatformSchema, effects: ReadonlyMap<string, string>): string[] {
  const listed = new Map(schema.actions.map((action) => [action.tool, action.effect]));
  const problems: string[] = [];
  for (const [tool, effect] of effects) {
    if (!listed.has(tool)) problems.push(`src/${schema.platform}/schema.yaml doesn't list ${tool}: every ${schema.platform} tool is an account action in it`);
    else if (listed.get(tool) !== effect) problems.push(`src/${schema.platform}/schema.yaml says ${tool} is ${listed.get(tool)}, but the command says ${effect}`);
  }
  for (const tool of listed.keys()) if (!effects.has(tool)) problems.push(`src/${schema.platform}/schema.yaml lists ${tool}, which is not a ${schema.platform} tool`);
  return problems;
}

if (import.meta.main) {
  const { COMMANDS } = await import("../../src/cli/runner/index.ts");
  const entries = commandTools(COMMANDS);
  const tools = new Set(entries.map((entry) => entry.tool));
  const problems: string[] = [];
  const commits = new Set<string>();
  let actions = 0;
  let reads = 0;
  for (const platform of PLATFORMS as readonly Platform[]) {
    try {
      const schema = loadPlatformSchema(platform, undefined, tools);
      problems.push(...coverageProblems(schema, new Map(entries.filter((entry) => entry.command.platform === platform).map((entry) => [entry.tool, entry.effect]))));
      commits.add(schema.treg.commit);
      actions += schema.actions.length;
      reads += Object.keys(schema.treg.reads).length;
    } catch (error) {
      if (!(error instanceof SchemaError)) throw error;
      problems.push(error.message);
    }
  }
  if (commits.size > 1) problems.push(`the schema.yaml files name ${commits.size} treg commits (${[...commits].map((commit) => commit.slice(0, 7)).join(", ")}): run bun scripts/schema/fromTreg.ts once for all of them`);
  if (problems.length) {
    console.error(`Platform schemas:\n${problems.map((problem) => `  - ${problem}`).join("\n")}\nbun scripts/schema/fromTreg.ts --treg <a treg checkout> rewrites them.`);
    process.exit(1);
  }
  console.log(`platformSchemas: ${PLATFORMS.length} platforms each have a schema.yaml that loads, listing every one of their tools as an account action (${actions}) and ${reads} public reads from treg ${[...commits][0]?.slice(0, 7)}.`);
}
