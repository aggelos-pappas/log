import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listState } from "../../storage/state/index.ts";
import { liveMcpProcesses, MCP_PROCESS_SCOPE, recordMcpProcess } from "./index.ts";
import type { McpProcessRecord } from "./index.ts";

const KEYS = ["LOG_INBOX_STATE", "LOG_DB"] as const;
const before: Record<string, string | undefined> = {};

beforeAll(() => {
  for (const key of KEYS) before[key] = process.env[key];
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "mcpProcesses"));
  delete process.env.LOG_DB;
});

afterAll(() => {
  for (const key of KEYS) {
    if (before[key] === undefined) delete process.env[key];
    else process.env[key] = before[key];
  }
});

describe("the MCP process registry", () => {
  test("records each process under its pid and lists the live ones", () => {
    recordMcpProcess({ pid: process.pid, parentPid: null, role: "child", root: null });
    const live = liveMcpProcesses();
    expect(live.map((each) => each.pid)).toContain(process.pid);
    expect(live.find((each) => each.pid === process.pid)).toMatchObject({ role: "child", alive: true });
  });

  test("drops a record whose pid is gone", () => {
    recordMcpProcess({ pid: 0, parentPid: null, role: "proxy", root: null });
    expect(liveMcpProcesses().map((each) => each.pid)).not.toContain(0);
    expect(listState<McpProcessRecord>(MCP_PROCESS_SCOPE).map((each) => each.key)).not.toContain("0");
  });

  test("an unreadable state db is not a crash", () => {
    expect(liveMcpProcesses(() => false)).toEqual([]);
  });
});
