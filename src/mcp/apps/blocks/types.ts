export const BLOCKS_URI = "ui://log/blocks";
export const BLOCKS_TOOL = "showBlocks";
export const OVERVIEW_TOOL = "logOverview";
export const BLOCKS_DESCRIPTION = "GenUI blocks drawn in the chat: checklists, timelines, calendars, tiles, flows, steps, forms, kpis and the rest of the GenUI set";
export const BLOCK_TYPE_NAMES = ["chart", "kpis", "stat", "table", "list", "timeline", "callout", "heading", "text", "source", "images", "image", "calendar", "upnext", "weather", "progress", "streak", "heatmap", "flip", "flow", "steps", "layers", "divider", "badge", "link", "bar", "actions", "button", "tiles", "checklist", "calculator", "simulate", "form", "row", "section", "grid", "columns", "tabs", "stateMachine", "networkMap", "person", "people", "reachOut", "thread"] as const;
export const PAGE_ONLY_BLOCKS = ["briefing", "tracker", "prepared"] as const;
export const BLOCKS_LIMITS = { blocks: 60, title: 120, json: 400_000 } as const;
export const BLOCKS_REFUSALS = ["blocksInvalid", "blocksEmpty", "blocksTooLarge"] as const;
export type BlocksRefusal = (typeof BLOCKS_REFUSALS)[number];

export interface Dropped {
  path: string;
  why: string;
}

export interface BlocksPayload {
  title?: string;
  subtitle?: string;
  blocks: Record<string, unknown>[];
  dropped: Dropped[];
}

export const BLOCKS_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "The card's title" },
    subtitle: { type: "string", description: "The line under the title" },
    blocks: { type: "array", items: { type: "object" }, description: "The blocks drawn, as the renderer read them" },
    dropped: { type: "array", items: { type: "object", properties: { path: { type: "string" }, why: { type: "string" } }, required: ["path", "why"] }, description: "Each block left out and why" },
    error: { type: "string", description: "The refusal code, when the blocks were refused" },
    issues: { type: "array", items: { type: "string" }, description: "What to fix, when refused" },
  },
} as const;
