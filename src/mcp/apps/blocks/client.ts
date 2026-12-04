import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { rulesLine } from "../../server/helpers/agentRules.ts";
import { guideLine } from "../../server/helpers/guides.ts";
import { MCP_APP_MIME_TYPE } from "../browserView/types.ts";
import { appResourceMeta } from "../meta.ts";
import { fileURLToPath } from "node:url";
import { OVERVIEW_DEPS, overviewBlocks } from "./helpers/index.ts";
import type { OverviewDeps } from "./helpers/index.ts";
import { blocksText } from "./helpers/text.ts";
import { fillThreads } from "../../../people/threadFill/index.ts";
import { hatedNames, withoutHatedCards } from "../../../people/hated/index.ts";
import { db } from "../../../inbox/store/index.ts";
import { BLOCK_TYPE_NAMES, BLOCKS_DESCRIPTION, BLOCKS_OUTPUT_SCHEMA, BLOCKS_LIMITS, BLOCKS_TOOL, BLOCKS_URI, OVERVIEW_TOOL } from "./types.ts";
import type { BlocksPayload, BlocksRefusal } from "./types.ts";

export interface BlocksServer {
  readLogBlocks: (raw: unknown) => { blocks: Record<string, unknown>[]; dropped: { path: string; why: string }[] };
  knownBlockTypes: () => string[];
  blocksHtml: () => Promise<string>;
  blocksPreviewHtml: (baked: unknown) => Promise<string>;
}

const BLOCKS_SERVER = fileURLToPath(new URL("./widget/server.ts", import.meta.url));
let blocksServer: Promise<BlocksServer> | null = null;
export const loadBlocksServer = (): Promise<BlocksServer> => (blocksServer ??= import(BLOCKS_SERVER) as Promise<BlocksServer>);

type ObjectSchema = { type: "object"; [key: string]: unknown };

export interface BlocksToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: ObjectSchema;
  outputSchema: ObjectSchema;
  annotations: { title: string; readOnlyHint: true; destructiveHint: false; idempotentHint: true; openWorldHint: false };
  _meta?: Record<string, unknown>;
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

export function showBlocksTool(): BlocksToolDefinition {
  return {
    name: BLOCKS_TOOL,
    title: "Show blocks",
    description: [
      "Draw GenUI blocks (checklists, timelines, calendars, tiles, flows, steps, forms) in the chat as a card: the same blocks Hermes draws with show_blocks, in any MCP Apps host.",
      `Block types: ${BLOCK_TYPE_NAMES.join(", ")}. Containers (row, section, grid, columns, tabs) take children.`,
      "A block that doesn't fit is dropped with a note saying why, never drawn broken. Hosts that can't draw get the blocks as text.",
      'A thread block shows one chat and the reply you propose, filled from log.db: {"type":"thread","person":{"name":"Ana"},"from":{"platform":"x","account":"<account>","with":"<handle>"},"draft":{"lines":["first message","second"],"score":"voice 0.81"}}.',
      'Example: {"title":"This week","blocks":[{"type":"kpis","items":[{"label":"Replies","value":12}]},{"type":"table","columns":["Who","When"],"rows":[["Ana","2h ago"]]}]}',
      guideLine("ui"),
      rulesLine(BLOCKS_TOOL),
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", maxLength: BLOCKS_LIMITS.title, description: "The card's title" },
        subtitle: { type: "string", maxLength: 200, description: "One line under the title" },
        blocks: { type: "array", maxItems: BLOCKS_LIMITS.blocks, items: { type: "object" }, description: "The blocks, in order; each has a type" },
      },
      required: ["blocks"],
      additionalProperties: false,
    },
    outputSchema: { ...BLOCKS_OUTPUT_SCHEMA } as ObjectSchema,
    annotations: { title: "Show blocks", ...READ_ONLY },
  };
}

export function overviewTool(): BlocksToolDefinition {
  return {
    name: OVERVIEW_TOOL,
    title: "log overview",
    description: ["The log overview card: every account and whether it is signed in, its writes, accounts in cooldown, and the people on the inbox list. Reads log.db and the governors; sends nothing.", guideLine("ui"), rulesLine(OVERVIEW_TOOL)].join("\n"),
    inputSchema: {
      type: "object",
      properties: { since: { type: "string", maxLength: 20, description: "How far back to look for who is waiting, like 7d or 48h (default 14d)" } },
      additionalProperties: false,
    },
    outputSchema: { ...BLOCKS_OUTPUT_SCHEMA } as ObjectSchema,
    annotations: { title: "log overview", ...READ_ONLY },
  };
}

function refused(code: BlocksRefusal, issues: string[]): CallToolResult {
  return { isError: true, content: [{ type: "text", text: `${code}: ${issues.join("; ")}` }], structuredContent: { error: code, issues } };
}

const line = (value: unknown, max: number): string | undefined => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined);

export function blocksResult(payload: BlocksPayload, ui: boolean): CallToolResult {
  const notes = payload.dropped.length ? `\n\nLeft out: ${payload.dropped.map((d) => `${d.path || "top"} (${d.why})`).join("; ")}` : "";
  if (ui) return { content: [{ type: "text", text: `The card "${payload.title ?? "blocks"}" is shown to the person with ${payload.blocks.length} block(s). Reply with what it means in a sentence or two, not the numbers again.${notes}` }], structuredContent: { ...payload } };
  return { content: [{ type: "text", text: `${blocksText(payload.blocks, payload.title, payload.subtitle)}${notes}` }], structuredContent: { ...payload } };
}

function hatedNamesNow(): Set<string> {
  try {
    return hatedNames(db());
  } catch {
    return new Set();
  }
}

export async function runShowBlocks(input: unknown, ui: boolean): Promise<CallToolResult> {
  const given = (input ?? {}) as Record<string, unknown>;
  if (!Array.isArray(given.blocks)) return refused("blocksInvalid", ["blocks: send a list of blocks, each with a type"]);
  if (given.blocks.length > BLOCKS_LIMITS.blocks) return refused("blocksTooLarge", [`blocks: at most ${BLOCKS_LIMITS.blocks}, got ${given.blocks.length}`]);
  if (JSON.stringify(given.blocks).length > BLOCKS_LIMITS.json) return refused("blocksTooLarge", [`blocks: at most ${BLOCKS_LIMITS.json} characters of JSON`]);
  const filled = fillThreads(given.blocks);
  const wanted = withoutHatedCards(filled.blocks, hatedNamesNow());
  const read = (await loadBlocksServer()).readLogBlocks(wanted.blocks);
  const blocks = read.blocks;
  const dropped = [...filled.dropped, ...wanted.dropped, ...read.dropped];
  if (!blocks.length) return refused("blocksEmpty", ["no block could be drawn", ...dropped.map((d) => `${d.path}: ${d.why}`)]);
  return blocksResult({ title: line(given.title, BLOCKS_LIMITS.title), subtitle: line(given.subtitle, 200), blocks, dropped }, ui);
}

export async function runOverview(input: unknown, ui: boolean, deps: OverviewDeps = OVERVIEW_DEPS): Promise<CallToolResult> {
  const since = line((input as Record<string, unknown> | undefined)?.since, 20) ?? "14d";
  const built = overviewBlocks(deps, since);
  const { blocks, dropped } = (await loadBlocksServer()).readLogBlocks(built.blocks);
  return blocksResult({ title: built.title, subtitle: built.subtitle, blocks, dropped }, ui);
}

export function blocksTools(): BlocksToolDefinition[] {
  return [showBlocksTool(), overviewTool()];
}

export const BLOCKS_TOOLS = new Set<string>([BLOCKS_TOOL, OVERVIEW_TOOL]);

export function isBlocksTool(name: string): boolean {
  return BLOCKS_TOOLS.has(name);
}

export function runBlocksTool(name: string, input: unknown, ui: boolean): Promise<CallToolResult> {
  return name === OVERVIEW_TOOL ? runOverview(input, ui) : runShowBlocks(input, ui);
}

export async function readBlocksResource() {
  return { contents: [{ uri: BLOCKS_URI, mimeType: MCP_APP_MIME_TYPE, text: await (await loadBlocksServer()).blocksHtml(), _meta: appResourceMeta({ connectDomains: [], resourceDomains: [] }, false, BLOCKS_DESCRIPTION) }] };
}
