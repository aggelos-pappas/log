import { describe, expect, test } from "bun:test";
import { ReloadProxy } from "./index.ts";
import { isModernMessage } from "../stateless/index.ts";
import type { ChildEvents, ReloadChild, ReloadState } from "./index.ts";

interface FakeChild extends ReloadChild {
  lines: string[];
  events: ChildEvents;
  dead: boolean;
}

function rig() {
  const children: FakeChild[] = [];
  const client: string[] = [];
  const logs: string[] = [];
  const states: ReloadState[] = [];
  let stamp = 100;
  let root = "/first";
  const roots: string[] = [];
  let jobs: string[] = [];
  const proxy = new ReloadProxy({
    startChild: (events, from) => {
      roots.push(from);
      const child: FakeChild = { pid: 1000 + children.length, lines: [], events, dead: false, write: (line) => child.lines.push(line), kill: () => (child.dead = true) };
      children.push(child);
      return child;
    },
    stamp: () => stamp,
    root: () => root,
    jobsRunning: () => jobs,
    toClient: (line) => client.push(line),
    log: (line) => logs.push(line),
    record: (state) => states.push({ ...state }),
    now: () => 0,
  });
  proxy.start();
  return {
    proxy,
    children,
    client,
    logs,
    states,
    roots,
    setStamp: (n: number) => (stamp = n),
    setRoot: (to: string) => (root = to),
    setJobs: (j: string[]) => (jobs = j),
    init: () => {
      proxy.fromClient(JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-06-18", clientInfo: { name: "claude-code" } } }));
      children[0].events.onLine(JSON.stringify({ jsonrpc: "2.0", id: 0, result: { serverInfo: { name: "log" } } }));
      proxy.fromClient(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
    },
  };
}

const META = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
const modern = (id: number, method = "tools/call") => JSON.stringify({ jsonrpc: "2.0", id, method, params: { name: "timing", _meta: META } });
const call = (id: number) => JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "timing", arguments: {} } });
const answer = (id: number | string) => JSON.stringify({ jsonrpc: "2.0", id, result: { content: [] } });

describe("reload proxy", () => {
  test("passes every message both ways while the code hasn't changed", () => {
    const r = rig();
    r.init();
    r.proxy.fromClient(call(1));
    r.children[0].events.onLine(answer(1));
    expect(r.children).toHaveLength(1);
    expect(r.children[0].lines.at(-1)).toBe(call(1));
    expect(r.client.at(-1)).toBe(answer(1));
  });

  test("a code change starts a new server, replays initialize, swaps and says the tools changed", () => {
    const r = rig();
    r.init();
    r.setStamp(200);
    r.proxy.fromClient(call(2));
    expect(r.children).toHaveLength(2);
    const replay = JSON.parse(r.children[1].lines[0]);
    expect(replay.method).toBe("initialize");
    expect(replay.params.clientInfo.name).toBe("claude-code");
    expect(r.children[1].lines).not.toContain(call(2));
    r.children[1].events.onLine(answer(replay.id));
    expect(r.children[0].dead).toBe(true);
    expect(r.children[1].lines).toContain(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
    expect(r.children[1].lines.at(-1)).toBe(call(2));
    expect(r.client).toContain(JSON.stringify({ jsonrpc: "2.0", method: "notifications/tools/list_changed" }));
    expect(r.client.some((l) => l.includes(String(replay.id)))).toBe(false);
    expect(r.states.at(-1)).toMatchObject({ childPid: r.children[1].pid, childStamp: 200, reloads: 1, waitingOn: null });
  });

  test("a client that never says initialize still moves to new code, with nothing sent to it that it didn't ask for", () => {
    const r = rig();
    r.proxy.fromClient(modern(0, "server/discover"));
    r.children[0].events.onLine(answer(0));
    r.setStamp(200);
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
    const probe = JSON.parse(r.children[1].lines[0]);
    expect(probe.method).toBe("server/discover");
    expect(isModernMessage(probe)).toBe(true);
    r.proxy.fromClient(modern(1));
    expect(r.children[0].dead).toBe(false);
    r.children[1].events.onLine(answer(probe.id));
    expect(r.children[0].dead).toBe(true);
    expect(r.children[1].lines).toEqual([JSON.stringify(probe), modern(1)]);
    expect(r.client).toEqual([answer(0)]);
    r.children[1].events.onLine(answer(1));
    expect(r.client).toEqual([answer(0), answer(1)]);
  });

  test("a crash under such a client answers its call and starts the server again", () => {
    const r = rig();
    r.proxy.fromClient(modern(1));
    r.children[0].events.onExit(1);
    expect(JSON.parse(r.client.at(-1)!)).toMatchObject({ id: 1, error: { code: -32603 } });
    expect(JSON.parse(r.children[1].lines[0]).method).toBe("server/discover");
    r.proxy.fromClient(modern(2));
    r.children[1].events.onLine(answer(JSON.parse(r.children[1].lines[0]).id));
    expect(r.children[1].lines.at(-1)).toBe(modern(2));
  });

  test("a client that asks with discover and then says initialize is served as the older kind", () => {
    const r = rig();
    r.proxy.fromClient(modern(9, "server/discover"));
    r.children[0].events.onLine(answer(9));
    r.init();
    r.setStamp(200);
    r.proxy.tick();
    expect(JSON.parse(r.children[1].lines[0]).method).toBe("initialize");
  });

  test("a reload waits for a call in flight", () => {
    const r = rig();
    r.init();
    r.proxy.fromClient(call(3));
    r.setStamp(200);
    r.proxy.tick();
    expect(r.children).toHaveLength(1);
    expect(r.states.at(-1)?.waitingOn).toContain("1 call(s) in flight");
    r.children[0].events.onLine(answer(3));
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
  });

  test("a running job never holds the new code back: the old server keeps the job and stops when it ends", () => {
    const r = rig();
    r.init();
    r.setJobs(["job job1 (twitterQueueSendLive)"]);
    r.setStamp(200);
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
    r.children[1].events.onLine(answer("logMcpReload-2"));
    expect(r.children[0].dead).toBe(false);
    r.proxy.fromClient(call(4));
    expect(r.children[1].lines.at(-1)).toBe(call(4));
    r.setJobs([]);
    r.proxy.tick();
    expect(r.children[0].dead).toBe(true);
    expect(r.children[1].dead).toBe(false);
  });

  test("a call the client cancelled no longer holds a reload back", () => {
    const r = rig();
    r.init();
    r.proxy.fromClient(call(4));
    r.proxy.fromClient(JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 4, reason: "interrupted" } }));
    r.setStamp(200);
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
  });

  test("a crash mid-call answers the call with an error and starts the server again", () => {
    const r = rig();
    r.init();
    r.proxy.fromClient(call(4));
    r.children[0].events.onExit(1);
    const error = JSON.parse(r.client.at(-1)!);
    expect(error).toMatchObject({ id: 4, error: { code: -32603 } });
    expect(error.error.message).toContain("logMcpRestarted");
    expect(r.children).toHaveLength(2);
    expect(JSON.parse(r.children[1].lines[0]).method).toBe("initialize");
  });

  test("new code that fails to start keeps the old server and says why", () => {
    const r = rig();
    r.init();
    r.setStamp(200);
    r.proxy.tick();
    r.children[1].events.onExit(1);
    expect(r.children[0].dead).toBe(false);
    expect(r.states.at(-1)?.lastError).toContain("didn't start");
    r.proxy.fromClient(call(5));
    expect(r.children[0].lines.at(-1)).toBe(call(5));
    r.children[0].events.onLine(answer(5));
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
    r.setStamp(300);
    r.proxy.tick();
    expect(r.children).toHaveLength(3);
  });

  test("an intended kill of the old server is not taken for a crash", () => {
    const r = rig();
    r.init();
    r.setStamp(200);
    r.proxy.tick();
    const replay = JSON.parse(r.children[1].lines[0]);
    r.children[1].events.onLine(answer(replay.id));
    r.children[0].events.onExit(null);
    expect(r.children).toHaveLength(2);
    expect(r.logs.some((l) => l.includes("starting it again"))).toBe(false);
  });

  test("a switch to another folder swaps the server even when that folder's files are older, and says the tools changed", () => {
    const r = rig();
    r.init();
    r.setRoot("/second");
    r.setStamp(50);
    r.proxy.fromClient(call(6));
    expect(r.roots).toEqual(["/first", "/second"]);
    r.children[1].events.onLine(answer("logMcpReload-2"));
    expect(r.children[0].dead).toBe(true);
    expect(r.children[1].lines.at(-1)).toBe(call(6));
    expect(r.states.at(-1)?.childRoot).toBe("/second");
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
  });

  test("a folder whose server doesn't start leaves the old one serving, and isn't tried again until something changes", () => {
    const r = rig();
    r.init();
    r.setRoot("/broken");
    r.proxy.tick();
    r.children[1].events.onExit(1);
    r.proxy.fromClient(call(7));
    expect(r.children[0].lines.at(-1)).toBe(call(7));
    r.children[0].events.onLine(answer(7));
    r.proxy.tick();
    expect(r.children).toHaveLength(2);
    r.setRoot("/third");
    r.proxy.tick();
    expect(r.roots).toEqual(["/first", "/broken", "/third"]);
  });

  test("the old server dying mid-switch doesn't start a second new one", () => {
    const r = rig();
    r.init();
    r.setRoot("/second");
    r.proxy.fromClient(call(8));
    r.children[0].events.onExit(1);
    expect(r.children).toHaveLength(2);
    r.children[1].events.onLine(answer("logMcpReload-2"));
    expect(r.children[1].lines.at(-1)).toBe(call(8));
  });
});
