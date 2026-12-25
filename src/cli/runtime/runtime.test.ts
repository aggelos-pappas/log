import { describe, expect, test } from "bun:test";
import { REPORT_URI } from "../../mcp/apps/index.ts";
import { AROUND_READ_TOOL, REPLIES_TOOL } from "../../mcp/apps/mapCards/types.ts";
import { cardOfTool } from "../../mcp/apps/cards.ts";
import { MCP_ANSWER_FIELD, guideOperation, reportOperation, toolManifest, toolRunner, uiResources } from "./index.ts";
import { LOADS_EVERY_TOOL_MS } from "../../../scripts/tests/timeouts.ts";

const SPEC = { title: "Fake report", blocks: [{ type: "barChart", title: "Messages by person", data: [{ label: "Fake One", value: 3 }] }] };

describe("the hosted relay serves the report widget", () => {
  test("the manifest carries report, with the widget meta only for MCP Apps clients", async () => {
    const plain = await toolManifest({ names: ["report", "reportData"] });
    const plainTools = (plain.result as { tools: { name: string; _meta?: unknown }[] }).tools;
    expect(plainTools.map((tool) => tool.name).sort()).toEqual(["report", "reportData"]);
    expect(plainTools.find((tool) => tool.name === "report")?._meta).toBeUndefined();
    const ui = await toolManifest({ names: ["report"], ui: true });
    const report = (ui.result as { tools: { name: string; _meta?: { ui?: { resourceUri?: string } } }[] }).tools.find((tool) => tool.name === "report");
    expect(report?._meta?.ui?.resourceUri).toBe(cardOfTool("report")!.uri);
  });

  test("the hosted manifest is the stateless registry's reads, every card on, and the app tools", async () => {
    const manifest = await toolManifest({ all: true, names: ["sessionsSignIn", REPLIES_TOOL] });
    const { tools, reads } = manifest.result as { tools: { name: string; annotations?: { readOnlyHint?: boolean }; _meta?: { ui?: { resourceUri?: string } } }[]; reads: string[] };
    const byName = new Map(tools.map((tool) => [tool.name, tool]));
    expect(byName.get("report")?._meta?.ui?.resourceUri).toBe(cardOfTool("report")!.uri);
    expect(byName.get("browserView")?._meta?.ui?.resourceUri).toBe(cardOfTool("browserView")!.uri);
    expect(byName.get("sessionsSignIn")?._meta?.ui?.resourceUri).toBe(cardOfTool("browserView")!.uri);
    expect(byName.has("browserViewStream")).toBe(true);
    expect(byName.has(AROUND_READ_TOOL)).toBe(true);
    expect(reads).not.toContain(AROUND_READ_TOOL);
    expect(byName.has(REPLIES_TOOL)).toBe(true);
    expect(reads).toContain("accountsList");
    expect(reads).toContain("getGuide");
    expect(reads).not.toContain("sessionsSignIn");
    expect(reads).not.toContain("browserViewStream");
    expect(tools.some((tool) => tool.name.endsWith("Live"))).toBe(false);
    expect(reads.every((name) => byName.get(name)?.annotations?.readOnlyHint === true)).toBe(true);
    expect(tools.filter((tool) => "outputSchema" in tool).map((tool) => tool.name)).toEqual(["report"]);
  });

  test("a report asked for markdown too carries the view and the text table", async () => {
    const both = await reportOperation({ ...SPEC, ui: true, markdown: true });
    const result = both.result as { text: string; markdown: string; spec: { start: unknown }; summary: { shown: boolean } };
    expect(result.spec.start).toBeTruthy();
    expect(result.summary.shown).toBe(true);
    expect(result.markdown).toContain("Messages by person");
    expect(result.text).not.toBe(result.markdown);
  }, LOADS_EVERY_TOOL_MS);

  test("the report resource is listed and readable", async () => {
    const listed = await uiResources("uiResourcesList", {});
    expect((listed.result as { resources: { uri: string }[] }).resources.map((item) => item.uri)).toContain(REPORT_URI);
    const read = await uiResources("uiResourceRead", { uri: REPORT_URI });
    expect(read.state).toBe("succeeded");
    expect((await uiResources("uiResourceRead", { uri: "ui://log/nothing" })).state).toBe("failed");
  });

  test("a report returns markdown text and, for widget clients, its spec", async () => {
    const ui = await reportOperation({ ...SPEC, ui: true });
    expect(ui.state).toBe("succeeded");
    expect((ui.result as { text: string }).text).toContain("Fake report");
    expect((ui.result as { spec: { start: unknown } | null }).spec?.start).toBeTruthy();
    const refused = await reportOperation({ title: "t", blocks: [{ type: "pie", data: [] }] });
    expect(refused.state).toBe("failed");
  });

  test("getGuide is served on the hosted path, and ask routes the owner's words", async () => {
    const manifest = await toolManifest({ names: ["getGuide"] });
    expect((manifest.result as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(["getGuide"]);
    const routed = await guideOperation({ ask: "show me who has been messaging me" });
    expect((routed.result as { text: string }).text).toContain("(inbox/showMe)");
    expect((await guideOperation({ topic: "nope" })).state).toBe("failed");
  });
});

describe("the hosted runner keeps the play footer and next", () => {
  const authority = { teamId: "fakeTeam", actorUserId: "fakeActor", grantId: null } as unknown as Parameters<ReturnType<typeof toolRunner>>[2];
  const next = { tool: "repl", input: { account: "fakeBird" } };
  const stub = async () => ({ content: [{ type: "text", text: "the inbox" }], structuredContent: { exit: 0, ok: true, stdout: "the inbox", browsers: [{ account: "fakeBird" }], next } });

  test("a call after getGuide carries the play footer and next, and drops browsers", async () => {
    const run = toolRunner(stub);
    const loaded = await run("getGuide", { useCase: "twitter/getTheAction" }, authority);
    expect((loaded.result as { play: { id: string } }).play.id).toBe("twitter/getTheAction");
    const answer = await run("twitterDms", { account: "fakeBird" }, authority);
    const result = answer.result as Record<string, unknown>;
    expect(result.next).toEqual(next);
    expect(result.browsers).toBeUndefined();
    expect((result.play as { id: string; footer: string }).id).toBe("twitter/getTheAction");
    expect((result.play as { footer: string }).footer).toContain("This call is step 1");
  });

  test("another actor in the same team has no play", async () => {
    const run = toolRunner(stub);
    await run("getGuide", { useCase: "twitter/getTheAction" }, authority);
    const other = await run("twitterDms", { account: "fakeBird" }, { ...authority, actorUserId: "fakeOther" } as typeof authority);
    expect((other.result as Record<string, unknown>).play).toBeUndefined();
  });
});

describe("the hosted runner carries a card's whole answer", () => {
  const authority = { teamId: "fakeTeam", actorUserId: "fakeActor", grantId: null } as unknown as Parameters<ReturnType<typeof toolRunner>>[2];
  const card = { content: [{ type: "text", text: "Ivy" }], structuredContent: { drawn: true }, _meta: { "log/view": { view: "around", start: { cards: [] } } } };

  test("each tool that draws a card keeps its text, its summary and its view", async () => {
    const run = toolRunner(async () => card);
    for (const tool of ["showAround", "showCards", "logMap", "showBlocks", "showView", "logOverview", REPLIES_TOOL]) {
      const { state, result } = await run(tool, {}, authority);
      expect([tool, state, result]).toEqual([tool, "succeeded", { stdout: "Ivy", [MCP_ANSWER_FIELD]: card }]);
    }
  });

  test("a refused card says why, under its code", async () => {
    const run = toolRunner(async () => ({ isError: true, content: [{ type: "text", text: "cardFieldInvalid: no cards" }] }));
    const refused = await run("showCards", {}, authority);
    expect(refused.error).toEqual({ code: "cardFieldInvalid", message: "cardFieldInvalid: no cards" });
  });

  test("what the page itself asks for comes back whole, past the size the chat is held to", async () => {
    const data = "x".repeat(400_000);
    const run = toolRunner(async (tool) => ({ content: [{ type: "text", text: tool }], structuredContent: tool === AROUND_READ_TOOL ? { gz: data } : { data, revision: "r" } }));
    expect((await run(AROUND_READ_TOOL, { path: "/start" }, authority)).result).toEqual({ gz: data });
    expect((await run("browserViewFrame", { account: "fakeGuild" }, authority)).result).toEqual({ data, revision: "r" });
  });
});
