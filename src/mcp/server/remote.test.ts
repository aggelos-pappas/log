import { BLOCKS_OUTPUT_SCHEMA, isBlocksTool } from "../apps/blocks/index.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { isAppTool } from "../apps/index.ts";
import { AROUND_READ_TOOL, AROUND_TOOL, REPLIES_TOOL } from "../apps/mapCards/types.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import { createLogMcpServer, serveLogMcpHttp, TOOL_RESULT_SCHEMA } from "./index.ts";
import { reportOutputSchema } from "../apps/report/index.ts";
import { LOADS_EVERY_TOOL_MS, STARTS_SERVER_MS } from "../../../scripts/tests/timeouts.ts";

const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((stop) => stop()));

function serve(token: string | null) {
  const served = serveLogMcpHttp({ port: 0, token, context: { accounts: marketplaceFixture() }, server: { logDir: null, watchFlows: false } });
  stops.push(served.stop);
  return served;
}

async function clientOf(url: string, token: string | null) {
  const client = new Client({ name: "remoteTest", version: "0.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(url), token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : {});
  await client.connect(transport);
  stops.push(() => void client.close());
  return client;
}

describe("the log MCP server over Streamable HTTP (remote)", () => {
  test("a remote client with the token lists the tools and calls one, with its structured result", async () => {
    const served = serve("s3cret");
    const client = await clientOf(served.url, "s3cret");
    const { tools } = await client.listTools();
    expect(tools.some((t) => t.name === "facebookJoinGroup")).toBe(true);
    const result = await client.callTool({ name: "facebookAccounts", arguments: { json: true } });
    expect(result.isError).toBe(false);
    const structured = result.structuredContent as { exit: number; ok: boolean; json: unknown };
    expect(structured).toMatchObject({ exit: 0, ok: true });
    expect(Array.isArray(structured.json) || typeof structured.json === "object").toBe(true);
  }, STARTS_SERVER_MS);

  test("without the token: 401, nothing runs", async () => {
    const served = serve("s3cret");
    const response = await fetch(served.url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) });
    expect(response.status).toBe(401);
  });

  test("off loopback it refuses to start without a token", () => {
    expect(() => serveLogMcpHttp({ host: "0.0.0.0", port: 0, token: null })).toThrow("needs a token");
  });

  test("--live is only the live tool, and it still needs confirmLive over HTTP (rule 10)", async () => {
    const client = await clientOf(serve(null).url, null);
    const args = ["group", "--account", "galwayOne", "--group", "123", "--live"];
    const plain = await client.callTool({ name: "facebookJoin", arguments: { args } });
    expect(plain.isError).toBe(true);
    expect((plain.structuredContent as { stderr: string }).stderr).toContain("facebookJoinLive");
    const unconfirmed = await client.callTool({ name: "facebookJoinLive", arguments: { args } });
    expect(unconfirmed.isError).toBe(true);
    expect((unconfirmed.structuredContent as { stderr: string }).stderr).toContain("confirmLive");
  });
});

describe("what a client needs from the server (MCP client best practices)", () => {
  test("every tool declares the same outputSchema, and listChanged is on", async () => {
    const server = createLogMcpServer({ accounts: marketplaceFixture() }, { logDir: null, watchFlows: false });
    const client = new Client({ name: "test", version: "0.0.0" });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(b), client.connect(a)]);
    const { tools } = await client.listTools();
    expect(tools.filter((t) => t.name !== "getGuide" && t.name !== "report" && t.name !== "showView" && t.name !== "logMap" && t.name !== "showCards" && ![AROUND_TOOL, AROUND_READ_TOOL, REPLIES_TOOL].includes(t.name) && !isAppTool(t.name) && !isBlocksTool(t.name)).every((t) => JSON.stringify(t.outputSchema) === JSON.stringify(TOOL_RESULT_SCHEMA))).toBe(true);
    for (const name of ["showBlocks", "logOverview"]) expect(JSON.stringify(tools.find((t) => t.name === name)?.outputSchema)).toBe(JSON.stringify(BLOCKS_OUTPUT_SCHEMA));
    expect(JSON.stringify(tools.find((t) => t.name === "report")?.outputSchema)).toBe(JSON.stringify(reportOutputSchema()));
    expect(client.getServerCapabilities()?.tools?.listChanged).toBe(true);
    await client.close();
  }, LOADS_EVERY_TOOL_MS);
});

describe("log MCP over HTTP refuses other sites on loopback", () => {
  const init = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "rebinding", version: "0" } } };
  const post = (url: string, host: string, origin?: string) =>
    fetch(url, { method: "POST", headers: { host, ...(origin ? { origin } : {}), "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify(init) });

  test("a Host or Origin that isn't loopback gets 403, loopback still connects", async () => {
    const served = serveLogMcpHttp({ port: 0 });
    try {
      const port = new URL(served.url).port;
      expect((await post(served.url, "evil.example")).status).toBe(403);
      expect((await post(served.url, `evil.example:${port}`)).status).toBe(403);
      expect((await post(served.url, `127.0.0.1:${port}`, "http://evil.example")).status).toBe(403);
      expect((await post(served.url, `127.0.0.1:${port}`)).status).toBe(200);
      expect((await post(served.url, `localhost:${port}`, `http://localhost:${port}`)).status).toBe(200);
    } finally {
      served.stop();
    }
  }, STARTS_SERVER_MS);
});
