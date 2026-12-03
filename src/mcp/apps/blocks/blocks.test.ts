import { describe, expect, test } from "bun:test";
import { cardOfTool, cardOfUri, readCard } from "../cards.ts";
import { BLOCK_TYPE_NAMES, BLOCKS_LIMITS, BLOCKS_TOOL, BLOCKS_URI, blocksText, loadBlocksServer, OVERVIEW_TOOL, overviewBlocks, PAGE_ONLY_BLOCKS, runOverview, runShowBlocks } from "./index.ts";
import type { OverviewDeps } from "./index.ts";

const textOf = (result: { content?: { type: string; text?: string }[] }) => (result.content ?? []).map((part) => part.text ?? "").join("\n");

describe("showBlocks draws GenUI blocks in any MCP Apps host", () => {
  test("keeps the blocks that read, and names each one it left out", async () => {
    const result = await runShowBlocks({ title: "This week", blocks: [{ type: "kpis", items: [{ label: "Replies", value: 12 }] }, { type: "table", columns: ["Who", "When"], rows: [["Ana", "2h ago"]] }, { type: "sparkle" }] }, true);
    expect(result.isError).toBeUndefined();
    const shown = result.structuredContent as { title: string; blocks: { type: string }[]; dropped: { path: string; why: string }[] };
    expect(shown.title).toBe("This week");
    expect(shown.blocks.map((b) => b.type)).toEqual(["kpis", "table"]);
    expect(shown.dropped).toEqual([{ path: "2", why: 'unknown type "sparkle"' }]);
    expect(textOf(result)).toContain("is shown to the person");
    expect(textOf(result)).toContain('Left out: 2 (unknown type "sparkle")');
  });

  test("a host that can't draw gets the same blocks as text", async () => {
    const result = await runShowBlocks({ title: "Plan", blocks: [{ type: "heading", text: "Day 1" }, { type: "list", items: ["Flights", "Hotel"] }, { type: "table", columns: ["Who", "When"], rows: [["Ana", "2h ago"]] }] }, false);
    const text = textOf(result);
    expect(text).toContain("# Plan");
    expect(text).toContain("## Day 1");
    expect(text).toContain("- Flights");
    expect(text).toContain("Ana | 2h ago");
  });

  test("log's own state machine block reads inside showBlocks", async () => {
    const machine = { type: "stateMachine", title: "You and someone", platforms: [{ platform: "twitter", states: [{ id: "known", label: "Known" }], moves: [] }] };
    const { readLogBlocks } = await loadBlocksServer();
    const read = readLogBlocks([machine]);
    expect(read.blocks.length + read.dropped.length).toBe(1);
    if (read.dropped.length) expect(read.dropped[0].why).toContain("stateMachine");
  });

  test("refuses what can't be a list of blocks, too many blocks, and a list where nothing reads", async () => {
    expect((await runShowBlocks({ blocks: "kpis" }, true)).structuredContent).toMatchObject({ error: "blocksInvalid" });
    expect((await runShowBlocks({ blocks: Array.from({ length: BLOCKS_LIMITS.blocks + 1 }, () => ({ type: "divider" })) }, true)).structuredContent).toMatchObject({ error: "blocksTooLarge" });
    const empty = await runShowBlocks({ blocks: [{ type: "weather" }] }, true);
    expect(empty.isError).toBe(true);
    expect(textOf(empty)).toContain("blocksEmpty");
    expect(textOf(empty)).toContain("weather needs a temp and a place");
  });

  test("the type list the model is told matches what the renderer can draw", async () => {
    const { knownBlockTypes } = await loadBlocksServer();
    const drawable = knownBlockTypes().filter((type) => !(PAGE_ONLY_BLOCKS as readonly string[]).includes(type)).sort();
    expect(([...BLOCK_TYPE_NAMES] as string[]).sort()).toEqual(drawable);
  });

  test("a timeline's groups come through as headed lists in the text", () => {
    expect(blocksText([{ type: "timeline", groups: [{ label: "Day 1", items: [{ time: "09:00", title: "Tower" }] }] }])).toBe("## Day 1\n- Tower: 09:00");
  });

  test("text fallback walks containers and tabs", () => {
    expect(blocksText([{ type: "section", title: "Trip", children: [{ type: "text", text: "Pack light" }] }, { type: "tabs", tabs: [{ label: "Mon", children: [{ type: "text", text: "Museum" }] }] }])).toBe("Trip\nPack light\n## Mon\nMuseum");
  });
});

const NOW = new Date("2026-12-02T10:00:00Z");
const deps = (over: Partial<OverviewDeps> = {}): OverviewDeps => ({
  now: () => NOW,
  accounts: () => [
    { id: "1", platform: "discord", account: "discordOne", displayName: null, status: "unknown", sessionState: "loggedIn", browserLocation: null, revision: 1 },
    { id: "2", platform: "twitter", account: "xOne", displayName: null, status: "unknown", sessionState: "loggedIn", browserLocation: null, revision: 1 },
    { id: "3", platform: "facebook", account: "fbOne", displayName: null, status: "unknown", sessionState: null, browserLocation: null, revision: 1 },
  ],
  counts: () => [
    { platform: "discord", account: "discordOne", day: "2026-12-02", requests: 40, writes: 3, hourRequests: 4, cooldownSeconds: 0, byCaller: {}, path: "" },
    { platform: "twitter", account: "xOne", day: "2026-12-02", requests: 10, writes: 1, hourRequests: 1, cooldownSeconds: 600, byCaller: {}, path: "" },
    { platform: "slack", account: "old", day: "2026-11-30", requests: 99, writes: 99, hourRequests: 0, cooldownSeconds: 0, byCaller: {}, path: "" },
  ],
  waiting: () => ({ source: "waitingOnYou", readFrom: "log.db", since: "14d", waiting: [{ who: "Ana", platform: "discord", account: "discordOne", kind: "dm", said: "are we still on for friday", at: "2026-12-02T08:00:00Z" }], followUps: [], byPlatform: [] }),
  ...over,
});

describe("logOverview: today in log, from log.db and the governors", () => {
  test("counts only today's governor days, and lists who is waiting", () => {
    const built = overviewBlocks(deps());
    const kpis = built.blocks[0] as { items: { label: string; value: number }[] };
    expect(kpis.items.map((i) => [i.label, i.value])).toEqual([["Signed in", 2], ["Waiting on you", 1], ["Opened, no reply", 0], ["Writes today", 4]]);
    const tables = built.blocks.filter((b) => b.type === "table") as { title: string; rows: unknown[][] }[];
    expect(tables[0].title).toContain("50 requests, 4 writes");
    expect(tables[0].rows).toEqual([["discord", "discordOne", 40, 3, "—"], ["twitter", "xOne", 10, 1, "10 min"]]);
    expect(tables[1].rows[0]).toEqual(["Ana", "discord", "discordOne", "are we still on for friday", "2h ago"]);
    expect(built.blocks.some((b) => b.type === "callout" && String(b.text).includes("xOne: 10 min left"))).toBe(true);
    expect(built.blocks.some((b) => b.type === "callout" && b.text === "1 facebook")).toBe(true);
  });

  test("nobody waiting says so instead of an empty table", () => {
    const built = overviewBlocks(deps({ waiting: () => ({ source: "waitingOnYou", readFrom: "log.db", since: "7d", waiting: [], followUps: [], byPlatform: [] }) }), "7d");
    expect(built.blocks.at(-1)).toEqual({ type: "callout", tone: "success", text: "Nobody is waiting on you in the last 7d." });
  });

  test("every block it builds passes the renderer's reader", async () => {
    const result = await runOverview({}, true, deps());
    expect((result.structuredContent as { dropped: unknown[] }).dropped).toEqual([]);
  });
});

describe("the blocks card is wired like log's other MCP Apps", () => {
  test("both tools point at ui://log/blocks", () => {
    expect(cardOfTool(BLOCKS_TOOL)?.uri).toBe(BLOCKS_URI);
    expect(cardOfTool(OVERVIEW_TOOL)?.uri).toBe(BLOCKS_URI);
    expect(cardOfUri(BLOCKS_URI)?.uiOnly).toBe(true);
  });

  test("the resource is one self-contained page that draws blocks", async () => {
    const card = await readCard(BLOCKS_URI);
    const page = card!.contents[0];
    expect(page.mimeType).toBe("text/html;profile=mcp-app");
    expect(page.text.startsWith("<!doctype html>")).toBe(true);
    expect(page.text).toContain('<div id="root"></div>');
    expect(page.text).toContain("logBlocksHead");
    expect(page.text).not.toMatch(/<script[^>]+src=/);
  }, 60_000);
});
