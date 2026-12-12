import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PLATFORMS } from "../../src/cli/runner/helpers/platforms.ts";
import type { Platform } from "../../src/cli/runner/helpers/platforms.ts";
import type { Command } from "../../src/cli/runner/types.ts";
import { commandTools } from "../../src/mcp/server/helpers/toolsFromCommands.ts";
import { FIELD_TYPES, schemaPath, schemaProblems, TREG_PLATFORM_NAMES, TREG_REPO } from "../../src/platformKit/schema/index.ts";
import type { AccountAction, FieldType, PlatformSchema, PublicRead, SchemaField } from "../../src/platformKit/schema/index.ts";

const ROOT = join(import.meta.dir, "..", "..");
const CATALOG = join("src", "treg", "catalog");
const OWN_ACCOUNT = "own_account";
const THING_WORDS = ["profile", "detail", "info"];
const PLAIN = /^[A-Za-z0-9_][A-Za-z0-9_.\-]*$/;
const RESERVED = /^(true|false|null|yes|no|on|off|~|[0-9.+\-]+)$/i;

export const FILLS: Readonly<Record<string, string>> = {
  twitterDmLive: "x.dm.message.send",
  twitterDms: "x.chat.conversations.list",
  twitterPostLive: "x.post.create",
  twitterReplyLive: "x.post.reply",
  twitterLikeLive: "x.post.like",
  twitterRepostLive: "x.post.repost",
  twitterFollowLive: "x.user.follow",
  instagramSendLive: "instagram.message.send",
  instagramDms: "instagram.messages.list",
  instagramPostLive: "instagram.post.create",
  tiktokPostLive: "tiktok.video.publish",
  linkedinPostLive: "linkedin.user.post.create",
  youtubePostLive: "youtube.video.upload",
  slackSendLive: "slack.message.send",
  slackRead: "slack.messages.history",
  slackReactLive: "slack.reaction.add",
};

interface TregEndpoint {
  capability?: string;
  platform?: string;
  scope?: string;
}

interface TregContract {
  identity?: Record<string, unknown>[];
  output?: Record<string, { type?: unknown; required?: unknown } | null>;
}

export interface TregCatalog {
  commit: string;
  contracts: Record<string, TregContract>;
  capabilities: ReadonlySet<string>;
  rows: { provider: string; capability: string; platform: string; own: boolean }[];
}

export function camelOf(name: string): string {
  return name.replace(/_+([a-zA-Z0-9])/g, (_, letter: string) => letter.toUpperCase());
}

function yamlOf(path: string): unknown {
  return Bun.YAML.parse(readFileSync(path, "utf8"));
}

export function readTregCatalog(checkout: string): TregCatalog {
  const dir = join(checkout, CATALOG);
  if (!existsSync(join(dir, "contracts.yaml"))) throw new Error(`${dir} has no contracts.yaml: give a checkout of ${TREG_REPO}`);
  const commit = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true }).trim();
  const contracts = ((yamlOf(join(dir, "contracts.yaml")) as { contracts?: Record<string, TregContract> }).contracts ?? {}) as Record<string, TregContract>;
  const rows: TregCatalog["rows"] = [];
  const capabilities = new Set<string>();
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".yaml")).sort()) {
    const parsed = yamlOf(join(dir, file)) as { provider?: string; endpoints?: TregEndpoint[] } | null;
    if (!parsed || !Array.isArray(parsed.endpoints) || typeof parsed.provider !== "string") continue;
    for (const endpoint of parsed.endpoints) {
      if (!endpoint || typeof endpoint.capability !== "string") continue;
      capabilities.add(endpoint.capability);
      rows.push({ provider: parsed.provider, capability: endpoint.capability, platform: endpoint.platform ?? endpoint.capability.split(".")[0], own: endpoint.scope === OWN_ACCOUNT });
    }
  }
  return { commit, contracts, capabilities, rows };
}

function thingOf(capability: string): string | undefined {
  const parts = capability.split(".");
  return parts.length === 3 && THING_WORDS.includes(parts[2]) ? camelOf(parts[1]) : undefined;
}

function fieldOf(spec: { type?: unknown; required?: unknown } | null): SchemaField {
  const type = (FIELD_TYPES as readonly unknown[]).includes(spec?.type) ? (spec!.type as FieldType) : "object";
  return spec?.required === true ? { type, required: true } : { type };
}

export function readsOf(catalog: TregCatalog, tregPlatform: string): Record<string, PublicRead> {
  const providers = new Map<string, Set<string>>();
  for (const row of catalog.rows) {
    if (row.platform !== tregPlatform || row.own || !row.capability.startsWith(`${tregPlatform}.`)) continue;
    if (!providers.has(row.capability)) providers.set(row.capability, new Set());
    providers.get(row.capability)!.add(row.provider);
  }
  const reads: Record<string, PublicRead> = {};
  for (const capability of [...providers.keys()].sort()) {
    const contract = catalog.contracts[capability];
    const thing = thingOf(capability);
    const served = [...providers.get(capability)!].sort();
    if (!contract) {
      reads[capability] = { kind: "publicRead", contract: false, ...(thing ? { thing } : {}), providers: served };
      continue;
    }
    const fieldsFrom: Record<string, string> = {};
    const rename = (name: string): string => {
      const ours = camelOf(name);
      if (ours !== name) fieldsFrom[ours] = name;
      return ours;
    };
    const identity = (contract.identity ?? []).map((variant) => Object.keys(variant).map(rename));
    const fields = Object.fromEntries(Object.entries(contract.output ?? {}).map(([name, spec]) => [rename(name), fieldOf(spec)]));
    reads[capability] = { kind: "publicRead", contract: true, ...(thing ? { thing } : {}), identity, fields, ...(Object.keys(fieldsFrom).length ? { fieldsFrom } : {}), providers: served };
  }
  return reads;
}

export function platformToolEffects(commands: readonly Command[], platform: Platform): Map<string, AccountAction["effect"]> {
  return new Map(commandTools(commands).filter((entry) => entry.command.platform === platform).map((entry) => [entry.tool, entry.effect]));
}

export function actionsOf(existing: readonly AccountAction[], tools: ReadonlyMap<string, AccountAction["effect"]>, capabilities: ReadonlySet<string>): AccountAction[] {
  const kept = existing.filter((action) => tools.has(action.tool)).map((action) => ({ ...action, effect: tools.get(action.tool)! }));
  const known = new Set(kept.map((action) => action.tool));
  const added = [...tools.keys()].filter((tool) => !known.has(tool)).sort().map((tool): AccountAction => ({ tool, kind: "account", effect: tools.get(tool)!, ...(FILLS[tool] && capabilities.has(FILLS[tool]) ? { fills: FILLS[tool] } : {}) }));
  return [...kept, ...added];
}

function scalar(value: unknown): string {
  if (typeof value !== "string") return String(value);
  return PLAIN.test(value) && !RESERVED.test(value) ? value : JSON.stringify(value);
}

function flow(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(flow).join(", ")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).map(([key, item]) => `${scalar(key)}: ${flow(item)}`).join(", ")}}`;
  return scalar(value);
}

export function schemaText(schema: PlatformSchema): string {
  const lines = [
    "# What log can do and read on this platform. Format: docs/platforms/schemaYaml.md.",
    "# actions is written by hand (log's own tools; fills names the treg capability a tool does the job of).",
    "# treg is written by `bun scripts/schema/fromTreg.ts --treg <checkout>`: never edit it by hand.",
    `platform: ${schema.platform}`,
    schema.actions.length ? "actions:" : "actions: []",
    ...schema.actions.map((action) => `  - ${flow(action)}`),
    "treg:",
    `  repo: ${schema.treg.repo}`,
    `  commit: ${schema.treg.commit}`,
    `  platform: ${schema.treg.platform === null ? "null" : schema.treg.platform}`,
  ];
  const reads = Object.entries(schema.treg.reads);
  if (!reads.length) lines.push("  reads: {}");
  else {
    lines.push("  reads:");
    for (const [capability, read] of reads) {
      if (!read.contract) {
        lines.push(`    ${capability}: ${flow(read)}`);
        continue;
      }
      lines.push(`    ${capability}:`, "      kind: publicRead", "      contract: true");
      if (read.thing) lines.push(`      thing: ${read.thing}`);
      lines.push(`      identity: ${flow(read.identity)}`, "      fields:");
      for (const [name, field] of Object.entries(read.fields ?? {})) lines.push(`        ${name}: ${flow(field)}`);
      if (read.fieldsFrom) lines.push(`      fieldsFrom: ${flow(read.fieldsFrom)}`);
      lines.push(`      providers: ${flow(read.providers)}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

function existingActions(platform: Platform): AccountAction[] {
  const path = schemaPath(platform);
  if (!existsSync(path)) return [];
  const raw = yamlOf(path) as { actions?: AccountAction[] } | null;
  return Array.isArray(raw?.actions) ? raw.actions : [];
}

export function buildSchema(platform: Platform, catalog: TregCatalog, commands: readonly Command[], existing: readonly AccountAction[]): PlatformSchema {
  const tregPlatform = TREG_PLATFORM_NAMES[platform] ?? null;
  return {
    platform,
    actions: actionsOf(existing, platformToolEffects(commands, platform), catalog.capabilities),
    treg: { repo: TREG_REPO, commit: catalog.commit, platform: tregPlatform, reads: tregPlatform ? readsOf(catalog, tregPlatform) : {} },
  };
}

if (import.meta.main) {
  const at = process.argv.indexOf("--treg");
  const checkout = at > 0 ? process.argv[at + 1] : undefined;
  if (!checkout) {
    console.error(`Usage: bun scripts/schema/fromTreg.ts --treg <path to a checkout of ${TREG_REPO}> [--check]`);
    process.exit(1);
  }
  const check = process.argv.includes("--check");
  const catalog = readTregCatalog(checkout);
  const { COMMANDS } = await import("../../src/cli/runner/index.ts");
  const tools = new Set(commandTools(COMMANDS).map((entry) => entry.tool));
  const stale: string[] = [];
  for (const platform of PLATFORMS) {
    const schema = buildSchema(platform, catalog, COMMANDS, existingActions(platform));
    const problems = schemaProblems(JSON.parse(JSON.stringify(schema)), platform, tools);
    if (problems.length) {
      console.error(`src/${platform}/schema.yaml would not load:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
      process.exit(1);
    }
    const text = schemaText(schema);
    const path = schemaPath(platform);
    const before = existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : null;
    if (before === text) {
      console.log(`src/${platform}/schema.yaml: unchanged (${schema.actions.length} actions, ${Object.keys(schema.treg.reads).length} public reads)`);
      continue;
    }
    if (check) stale.push(platform);
    else {
      writeFileSync(path, text);
      console.log(`src/${platform}/schema.yaml: written (${schema.actions.length} actions, ${Object.keys(schema.treg.reads).length} public reads)`);
    }
  }
  if (stale.length) {
    console.error(`schema.yaml differs from treg ${catalog.commit.slice(0, 7)} for: ${stale.join(", ")}. Run it without --check.`);
    process.exit(1);
  }
  console.log(`schema: ${PLATFORMS.length} platforms at treg ${catalog.commit.slice(0, 7)} (${ROOT})`);
}
