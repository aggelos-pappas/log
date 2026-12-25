import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formToolName } from "../../cli/runner/helpers/commandInput.ts";
import { isPlatform, PLATFORM_LABELS, PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import type { Command } from "../../cli/runner/types.ts";
import type { FlowDefinition } from "../../browser/flow/index.ts";
import { CAPABILITIES } from "../../platformKit/capability/helpers/table.ts";
import { sdkMethods } from "../catalog/index.ts";
import { MAP_FILE, MAP_STATUSES, SPEC_FILE, SUPPORT_VALUES } from "./types.ts";
import type { LogToolFact, MappedOperation, MapStatus, SocialApiMap, SpecOperation } from "./types.ts";

const RETIRED = /^Retired\b/;
const LIVE = /Live$/;
const VERBS = ["get", "post", "put", "patch", "delete"] as const;

interface Spec {
  paths: Record<string, Record<string, { operationId?: string; summary?: string; tags?: string[] }>>;
}

export function specOperations(specText: string): SpecOperation[] {
  const { paths } = JSON.parse(specText) as Spec;
  return Object.entries(paths).flatMap(([path, item]) =>
    VERBS.flatMap((method) => {
      const operation = item[method];
      return operation?.operationId ? [{ id: operation.operationId, tag: operation.tags?.[0] ?? "", method, path, summary: operation.summary ?? "" }] : [];
    }),
  );
}

export function logToolFacts(commands: readonly Command[], flows: FlowDefinition[]): Map<string, LogToolFact> {
  const retired = new Set(commands.flatMap((command) => (command.input?.forms ?? []).filter((form) => RETIRED.test(form.summary)).map((form) => formToolName(command, form))));
  const shared = new Map(CAPABILITIES.map((capability) => [`${capability.noun}${capability.verb[0].toUpperCase()}${capability.verb.slice(1)}`, Object.entries(capability.platforms).flatMap(([platform, route]) => (retired.has(route.command + route.words.map((word) => word[0].toUpperCase() + word.slice(1)).join("")) ? [] : [platform]))]));
  return new Map(sdkMethods(commands, flows).map(({ tool, path }) => [tool, { tool, live: LIVE.test(tool), retired: retired.has(tool), covers: isPlatform(path[0]) ? [path[0]] : (shared.get(tool) ?? []) }]));
}

function toolProblems(at: string, tools: readonly string[] | undefined, facts: ReadonlyMap<string, LogToolFact>): string[] {
  return (tools ?? []).flatMap((tool) => {
    const fact = facts.get(tool);
    if (!fact) return [`${at}: log has no tool ${tool}`];
    if (fact.retired) return [`${at}: ${tool} is retired`];
    return fact.live ? [`${at}: name ${tool.replace(LIVE, "")}, not its Live twin`] : [];
  });
}

function entryProblems(at: string, entry: MappedOperation, facts: ReadonlyMap<string, LogToolFact>): string[] {
  if (!(MAP_STATUSES as readonly unknown[]).includes(entry.status)) return [`${at}: status ${String(entry.status)} is not one of ${MAP_STATUSES.join(", ")}`];
  const done = entry.status === "have" || entry.status === "partial";
  return [
    ...(done && !entry.tools?.length ? [`${at}: ${entry.status} names no log tool`] : []),
    ...(!done && entry.tools?.length ? [`${at}: ${entry.status} names a log tool`] : []),
    ...(entry.status === "partial" && !entry.note ? [`${at}: partial says nothing about what is left out`] : []),
    ...toolProblems(at, entry.tools, facts),
  ];
}

export function mapProblems(map: SocialApiMap, operations: readonly SpecOperation[], facts: ReadonlyMap<string, LogToolFact>, sha256: string): string[] {
  const ids = new Set(operations.map((operation) => operation.id));
  const tags = new Set(operations.map((operation) => operation.tag));
  const { columns, rows } = map.platforms;
  return [
    ...(map.upstream.sha256 === sha256 ? [] : [`${SPEC_FILE} is ${sha256}, not the ${map.upstream.sha256} the map was written for`]),
    ...operations.flatMap(({ id, tag }) => (Boolean(map.operations[id]) === Boolean(map.families[tag]) ? [map.operations[id] ? `${id} is mapped by itself and by its family ${tag}` : `${id} (${tag}) is not mapped`] : [])),
    ...Object.keys(map.operations).filter((id) => !ids.has(id)).map((id) => `${id} is not an operation of the schema`),
    ...Object.keys(map.families).filter((tag) => !tags.has(tag)).map((tag) => `${tag} is not a family of the schema`),
    ...[...Object.entries(map.operations), ...Object.entries(map.families)].flatMap(([at, entry]) => entryProblems(at, entry, facts)),
    ...columns.filter((column) => !isPlatform(column)).map((column) => `platforms: ${column} is not a log platform`),
    ...rows.flatMap((row) => [
      ...(row.theirs.length === columns.length ? [] : [`${row.action}: ${row.theirs.length} values for ${columns.length} platforms`]),
      ...row.theirs.filter((value) => !SUPPORT_VALUES.includes(value)).map((value) => `${row.action}: ${String(value)} is not one of ${SUPPORT_VALUES.join(", ")}`),
      ...row.operations.filter((id) => !map.operations[id]).map((id) => `${row.action}: ${id} is not mapped`),
    ]),
    ...map.logOnly.flatMap((entry) => toolProblems(entry.what, entry.tools, facts)),
  ];
}

export interface LoadedMap {
  map: SocialApiMap;
  operations: SpecOperation[];
  facts: Map<string, LogToolFact>;
}

export function loadSocialApiMap(root: string, commands: readonly Command[], flows: FlowDefinition[]): LoadedMap {
  const spec = readFileSync(join(root, SPEC_FILE));
  const map = Bun.YAML.parse(readFileSync(join(root, MAP_FILE), "utf8")) as SocialApiMap;
  const operations = specOperations(spec.toString("utf8"));
  const facts = logToolFacts(commands, flows);
  const problems = mapProblems(map, operations, facts, createHash("sha256").update(spec).digest("hex"));
  if (problems.length) throw new Error(`socialApiMapInvalid: ${MAP_FILE}\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  return { map, operations, facts };
}

const STATUS_WORDS: Readonly<Record<MapStatus, string>> = {
  have: "Yes",
  partial: "Partly",
  missing: "No",
  elsewhere: "Not a log platform",
  service: "Their service only",
};

const code = (text: string): string => `\`${text}\``;
const cell = (text: string): string => text.replaceAll("|", "\\|");

function toolsOnPlatform({ map, facts }: LoadedMap, ids: readonly string[], platform: string): string[] {
  return [...new Set(ids.flatMap((id) => map.operations[id].tools ?? []))].filter((tool) => facts.get(tool)!.covers.includes(platform));
}

export function socialApiMapMarkdown(loaded: LoadedMap): string {
  const { map, operations } = loaded;
  const { upstream } = map;
  const entryOf = (operation: SpecOperation) => map.operations[operation.id] ?? map.families[operation.tag];
  const count = (status: MapStatus) => operations.filter((operation) => entryOf(operation).status === status).length;
  const docsUrl = `https://github.com/${upstream.docsRepo}/blob/${upstream.docsCommit}/${upstream.docsPage}`;
  const labels = map.platforms.columns.map((column) => PLATFORM_LABELS[column as Platform]);
  const without = PLATFORMS.filter((platform) => !map.platforms.columns.includes(platform)).map((platform) => PLATFORM_LABELS[platform]);
  const tags = [...new Set(operations.map((operation) => operation.tag))];
  return [
    "# SocialAPI's schema against log",
    "",
    `Each of the ${operations.length} operations in [SocialAPI.ai's schema](../../vendor/socialApi/VENDORED.md), and the log tool that does the same job. It is the starting point for [log's own SDK](../../plans/sdk/logSdk.md).`,
    "",
    `Written by \`bun run docs:build\` from [the map](../../${MAP_FILE}). The build stops if an operation is missing from it, or if it names a tool log doesn't have or has retired. Not edited by hand. Every log tool is in [the reference](../reference.md), and what the SDK does today is in [its spec](../specs/sdk.md).`,
    "",
    "## In numbers",
    "",
    "| Does log do it | Operations | Meaning |",
    "| --- | --- | --- |",
    `| ${STATUS_WORDS.have} | ${count("have")} | The tools named do the job on the platforms they cover |`,
    `| ${STATUS_WORDS.partial} | ${count("partial")} | The note says what is left out |`,
    `| ${STATUS_WORDS.missing} | ${count("missing")} | No tool does it. Paid public reads through treg aren't counted |`,
    `| ${STATUS_WORDS.elsewhere} | ${count("elsewhere")} | Only for a platform log doesn't have |`,
    `| ${STATUS_WORDS.service} | ${count("service")} | Runs their hosted service: keys, customers, sign-in steps, file storage |`,
    "",
    "## Platform by platform",
    "",
    `The ${labels.length} platforms both have. The first word in each cell is SocialAPI's, from [their support table](${docsUrl}). After it comes log's tool, or "none". What a tool leaves out is in the note on its operation, further down.`,
    "",
    `| Action | ${labels.join(" | ")} |`,
    `| --- |${labels.map(() => " --- |").join("")}`,
    ...map.platforms.rows.map((row) => `| ${row.action} | ${map.platforms.columns.map((column, i) => `${row.theirs[i]} / ${toolsOnPlatform(loaded, row.operations, column).map(code).join(", ") || "none"}`).join(" | ")} |`),
    "",
    `Only log has ${without.slice(0, -1).join(", ")} and ${without.at(-1)}.`,
    "",
    "## What log does that their schema has no operation for",
    "",
    "| What | log's tools | Note |",
    "| --- | --- | --- |",
    ...map.logOnly.map((entry) => `| ${cell(entry.what)} | ${entry.tools.map(code).join(", ")} | ${cell(entry.note ?? "")} |`),
    "",
    "## Every operation",
    "",
    ...tags.flatMap((tag) => {
      const group = operations.filter((operation) => operation.tag === tag);
      const family = map.families[tag];
      if (family) return [`### ${tag}`, "", `${STATUS_WORDS[family.status]}${family.note ? `: ${family.note}` : "."} ${group.length} operations: ${group.map((operation) => code(operation.id)).join(", ")}.`, ""];
      return [
        `### ${tag}`,
        "",
        "| Operation | What it does | Does log do it | log's tools | Note |",
        "| --- | --- | --- | --- | --- |",
        ...group.map((operation) => {
          const entry = map.operations[operation.id];
          return `| ${code(operation.id)} | ${cell(operation.summary)} | ${STATUS_WORDS[entry.status]} | ${(entry.tools ?? []).map(code).join(", ")} | ${cell(entry.note ?? "")} |`;
        }),
        "",
      ];
    }),
  ].join("\n");
}
