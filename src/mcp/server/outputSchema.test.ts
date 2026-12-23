import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import type { JsonSchemaType } from "@modelcontextprotocol/sdk/validation";
import { openDatabase } from "../../storage/schema/index.ts";
import { buildGraph } from "../../relate/graph/index.ts";
import { MACHINE_NOW, seedMachineWorld } from "../../relate/machine/fixtures/machineWorld.ts";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import { MCP_APP_MIME_TYPE, UI_EXTENSION_ID } from "../apps/browserView/index.ts";
import { CARDS } from "../apps/cards.ts";
import { REPORT_TOOL, VIEW_TOOL } from "../apps/report/index.ts";
import { LOG_MAP_KIT_ENV, LOG_MAP_TOOL } from "../apps/logMap/types.ts";
import { AROUND_TOOL } from "../apps/mapCards/types.ts";
import { KIT_CARDS_TOOL } from "../apps/kitCards/types.ts";
import { createLogMcpServer, TOOL_RESULT_SCHEMA } from "./index.ts";
import { LOADS_EVERY_TOOL_MS } from "../../../scripts/tests/timeouts.ts";

process.env[LOG_MAP_KIT_ENV] = "off";

const HERMES = ["hermes", "agent"].join("-");
const UI = { extensions: { [UI_EXTENSION_ID]: { mimeTypes: [MCP_APP_MIME_TYPE] } } };

const SAMPLES: Record<string, { args: Record<string, unknown>; ok: boolean }[]> = {
  [LOG_MAP_TOOL]: [
    { args: {}, ok: true },
    { args: { query: "invoice", grouping: "people" }, ok: true },
    { args: { person: "nobody_here_at_all" }, ok: false },
    { args: { from: "relationships", person: "ivy_ops" }, ok: true },
    { args: { from: "relationships" }, ok: true },
    { args: { from: "relationships", room: "no room has this name" }, ok: false },
    { args: { from: "relationships", cypher: "MATCH p = (i:Identity)-[:SAID]->(r:Room) RETURN p LIMIT 5" }, ok: true },
    { args: { from: "relationships", cypher: "CREATE (n:Identity {key: 'x'}) RETURN n" }, ok: false },
  ],
  [AROUND_TOOL]: [
    { args: { map: true }, ok: true },
    { args: { person: "ivy_ops" }, ok: true },
  ],
  [KIT_CARDS_TOOL]: [
    { args: { cards: [{ family: "ask", head: { title: "Which one?" }, parts: [{ kind: "text", markdown: "Pick one." }], buttons: [{ label: "The first" }] }] }, ok: true },
    { args: { cards: [{ item: { face: "conversation", person: "Sam", turns: [{ text: "hello" }] } }] }, ok: true },
    { args: { cards: [{ parts: [{ kind: "facts", facts: [{ label: "Dinner", value: "8:00 PM", was: "7:30" }] }] }] }, ok: true },
    { args: { cards: [{ head: {} }] }, ok: false },
    { args: {}, ok: false },
  ],
  [REPORT_TOOL]: [
    { args: { title: "Fake numbers", blocks: [{ type: "stat", items: [{ label: "Messages in", value: 3 }] }] }, ok: true },
    { args: { title: "Fake numbers", blocks: [{ type: "nothing" }] }, ok: false },
  ],
  [VIEW_TOOL]: [
    { args: { title: "Fake numbers", blocks: [{ type: "stat", items: [{ label: "Messages in", value: 3 }] }] }, ok: true },
    { args: { title: "Fake numbers", blocks: [{ type: "nothing" }] }, ok: false },
  ],
  showBlocks: [
    { args: { title: "Fake numbers", blocks: [{ type: "kpis", items: [{ label: "Replies", value: 3 }] }, { type: "nothing" }] }, ok: true },
    { args: { blocks: [{ type: "nothing" }] }, ok: false },
    { args: { blocks: "kpis" }, ok: false },
  ],
  logOverview: [{ args: {}, ok: true }],
};

const scratch = mkdtempSync(join(tmpdir(), "logOutputSchema"));
const dbPath = join(scratch, "log.db");
const before = process.env.LOG_DB;

beforeAll(() => {
  seedMachineWorld(openDatabase(dbPath));
  buildGraph(dbPath, new Date(MACHINE_NOW));
  process.env.LOG_DB = dbPath;
});

afterAll(() => {
  if (before === undefined) delete process.env.LOG_DB;
  else process.env.LOG_DB = before;
  openDatabase(dbPath).close();
  Bun.gc(true);
  rmSync(scratch, { recursive: true, force: true });
});

async function connected(name: string, capabilities: Record<string, unknown>) {
  const server = createLogMcpServer({ accounts: marketplaceFixture() }, { logDir: null, watchFlows: false });
  const client = new Client({ name, version: "0.0.0" }, { capabilities });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

const validator = new AjvJsonSchemaValidator();

describe("every view tool's structuredContent matches the outputSchema it lists", () => {
  test("each view card tool drawn from log.db has samples here", () => {
    const viewTools = CARDS.filter((card) => card.uiOnly).flatMap((card) => card.tools);
    expect(viewTools.length).toBeGreaterThan(0);
    for (const tool of viewTools) expect(Object.keys(SAMPLES)).toContain(tool);
  });

  for (const [host, capabilities] of [[HERMES, {}], ["viewHost", UI], ["textHost", {}]] as const)
    test(`${host}: the listed schema validates every answer, refusals included`, async () => {
      const client = await connected(host, capabilities);
      const listed = new Map((await client.listTools()).tools.map((tool) => [tool.name, tool]));
      for (const [name, samples] of Object.entries(SAMPLES)) {
        const tool = listed.get(name);
        expect(tool?.outputSchema).toBeDefined();
        const check = validator.getValidator(tool!.outputSchema as JsonSchemaType);
        for (const sample of samples) {
          const result = await client.callTool({ name, arguments: sample.args });
          expect({ name, args: sample.args, isError: Boolean(result.isError), said: result.isError ? JSON.stringify(result.content).slice(0, 300) : null }).toMatchObject({ name, args: sample.args, isError: !sample.ok });
          if (result.structuredContent === undefined) {
            expect(result.isError).toBe(true);
            continue;
          }
          const verdict = check(result.structuredContent);
          expect({ name, args: sample.args, error: verdict.errorMessage ?? null }).toEqual({ name, args: sample.args, error: null });
        }
      }
    }, LOADS_EVERY_TOOL_MS);

});
