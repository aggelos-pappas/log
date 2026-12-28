import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { SLACK_PLATFORM } from "../../slack/account/session/index.ts";
import { runCli } from "../runner/index.ts";
import { slackDeps, slackToInboxOf, slackTypingOf } from "./index.ts";
import { typingNow } from "../../inbox/typing/index.ts";
import { withD } from "./helpers/index.ts";
import { liveLogVerdict } from "../../agentHooks/liveLog/index.ts";
import { chatEvents } from "../../inbox/store/index.ts";
import { takePending } from "../../inbox/watch/index.ts";
import { SPAWNS_PROCESS_MS } from "../../../scripts/tests/timeouts.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "slackOne", accountName: "slackOne", platform: "SLACK", cookies: { "d": "x".repeat(20) }, proxy: null } as never);
  return store;
}

async function run(argv: string[], engine?: PlatformEngineRun | ((spec: Record<string, unknown>) => PlatformEngineRun), store = fixture()) {
  const out: string[] = [];
  const err: string[] = [];
  const calls: string[] = [];
  const code = await runCli(argv, {
    accounts: store,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    directSlack: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      if (typeof engine === "function") return engine(spec as Record<string, unknown>);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "slackOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log slack session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["slack", "session", "check", "--account", "slackOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "slackOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["slackOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["slack", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("the engine answers sessionDead without contacting Slack when the cookies have no d", () => {
    const dir = mkdtempSync(join(tmpdir(), "slackEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ session: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "ping", account: "slackOne", platform: "slack", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [SLACK_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error || !engine.stdout.trim()) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "sessionDead", loginState: "loggedOut" });
  }, SPAWNS_PROCESS_MS);
});

const CHATS: PlatformEngineRun = { answer: { ok: true, loginState: "loggedIn", chats: [{ id: "D0EXAMPLE01", kind: "dm", name: null, members: ["Sam"] }, { id: "D0OTHER123", kind: "dm", name: null, members: ["Bethany"] }] }, refreshed: null };

describe("log slack chats, read and send", () => {
  test("a chat is matched by who it is with, then read", async () => {
    const r = await run(["slack", "read", "--account", "slackOne", "--chat", "sam", "--workspace", "team"], (spec) => (spec.action === "chats" ? CHATS : { answer: { ok: true, loginState: "loggedIn", chat: spec.chat, messages: [{ ts: "1", at: "2026-11-03T00:00:00Z", from: "Sam", text: "fairs", threadTs: null, replies: null }] }, refreshed: null }));
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["slackOne:chats", "slackOne:read"]);
    expect(r.out).toContain("fairs");
  });

  test("what a read finds is stored in the .db as backfill, so the voice gate inside a send has the chat's history", async () => {
    const chat = `D${Date.now()}`;
    const messages = [{ ts: "1.1", at: "2026-11-03T00:00:00Z", from: "Sam", text: "sent u 20", threadTs: null, replies: null }, { ts: "1.2", at: "2026-11-03T00:01:00Z", from: "me", text: "thanks bro", threadTs: null, replies: null }];
    const read = () => run(["slack", "read", "--account", "slackOne", "--chat", chat, "--workspace", "team"], { answer: { ok: true, loginState: "loggedIn", chat, messages }, refreshed: null });
    await read();
    await read();
    const stored = chatEvents("slack", "slackOne", (id) => id === chat);
    expect(stored.map((e) => [e.type, e.text, e.source])).toEqual([["message", "sent u 20", "backfill"], ["ownMessage", "thanks bro", "backfill"]]);
    expect(takePending().filter((m) => m.conversationId === chat)).toEqual([]);
  });

  test("workspaceNeeded lists the workspaces to pick from", async () => {
    const r = await run(["slack", "chats", "--account", "slackOne"], { answer: { ok: false, code: "workspaceNeeded", detail: "give --workspace", workspaces: [{ domain: "one" }, { domain: "two" }] }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.out).toContain("workspaceNeeded");
    expect(r.out).toContain("  two");
  });

  test("send is a dry run without --live and never calls the engine to send", async () => {
    slackDeps.profiles = () => ({});
    const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "first line\nsecond line"]);
    expect(r.code).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("2. second line");
  });

  test("send --live needs --approvedBy", async () => {
    const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "yo", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("send --live sends one engine call per line and stops at the first refusal", async () => {
    slackDeps.profiles = () => ({});
    slackDeps.wait = async () => {};
    let n = 0;
    const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "one\ntwo\nthree", "--live", "--approvedBy", "the owner"], () => (++n === 2 ? { answer: { ok: false, code: "slackRefused", detail: "chat.postMessage answered ratelimited" }, refreshed: null } : { answer: { ok: true, sent: [{ ts: String(n) }] }, refreshed: null }));
    expect(r.code).toBe(1);
    expect(r.calls).toEqual(["slackOne:send", "slackOne:send"]);
    expect(r.out).toContain("1 of 3 sent");
  });

  test("a multi-line send stops the moment they write back, and the rest is held", async () => {
    const saved = { ...slackDeps };
    slackDeps.profiles = () => ({});
    slackDeps.wait = async () => {};
    slackDeps.now = () => "2026-11-03T19:00:00.000Z";
    let checks = 0;
    slackDeps.incoming = (account, chat) => (++checks < 2 ? [] : [{ platform: "slack", account, conversationId: chat, with: "sam", text: "wait what", at: "2026-11-03T19:00:20.000Z", box: "dm", seenAt: "2026-11-03T19:00:20.500Z" }]);
    try {
      let n = 0;
      const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "one\ntwo\nthree", "--live", "--approvedBy", "the owner"], () => ({ answer: { ok: true, sent: [{ ts: String(++n) }] }, refreshed: null }));
      expect(r.code).toBe(1);
      expect(r.calls).toEqual(["slackOne:send", "slackOne:send"]);
      expect(r.out).toContain(">>> INTERRUPTED");
      expect(r.out).toContain('"wait what"');
      expect(r.out).toContain("not sent: three");
    } finally {
      Object.assign(slackDeps, saved);
    }
  });

  test("a line waits while they are typing, then goes out once they stop", async () => {
    const saved = { ...slackDeps };
    let waits = 0;
    slackDeps.profiles = () => ({});
    slackDeps.wait = async () => void waits++;
    slackDeps.now = () => "2026-11-03T19:00:00.000Z";
    slackDeps.incoming = () => [];
    slackDeps.typing = () => (waits >= 1 && waits < 4 ? ["U0ADA"] : []);
    try {
      let n = 0;
      const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "one\ntwo", "--live", "--approvedBy", "the owner"], () => ({ answer: { ok: true, sent: [{ ts: String(++n) }] }, refreshed: null }));
      expect(r.code).toBe(0);
      expect(r.calls).toEqual(["slackOne:send", "slackOne:send"]);
      expect(waits).toBeGreaterThan(1);
    } finally {
      Object.assign(slackDeps, saved);
    }
  });

  test("a one-line send waits out their typing too", async () => {
    const saved = { ...slackDeps };
    let waits = 0;
    slackDeps.profiles = () => ({});
    slackDeps.wait = async () => void waits++;
    slackDeps.now = () => "2026-11-03T19:00:00.000Z";
    slackDeps.incoming = () => [];
    slackDeps.typing = () => (waits < 3 ? ["U0ADA"] : []);
    try {
      const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "one", "--asOne", "--live", "--approvedBy", "the owner"], { answer: { ok: true, sent: [{ ts: "1" }] }, refreshed: null });
      expect(r.code).toBe(0);
      expect(r.calls).toEqual(["slackOne:send"]);
      expect(waits).toBe(3);
    } finally {
      Object.assign(slackDeps, saved);
    }
  });

  test("still typing at the limit holds the rest and says so", async () => {
    const saved = { ...slackDeps };
    let waits = 0;
    slackDeps.profiles = () => ({});
    slackDeps.wait = async () => void waits++;
    slackDeps.now = () => "2026-11-03T19:00:00.000Z";
    slackDeps.incoming = () => [];
    slackDeps.typing = () => (waits ? ["U0ADA"] : []);
    try {
      let n = 0;
      const r = await run(["slack", "send", "--account", "slackOne", "--chat", "D0EXAMPLE01", "--text", "one\ntwo\nthree", "--live", "--approvedBy", "the owner"], () => ({ answer: { ok: true, sent: [{ ts: String(++n) }] }, refreshed: null }));
      expect(r.code).toBe(1);
      expect(r.calls).toEqual(["slackOne:send"]);
      expect(r.out).toContain(">>> STILL TYPING");
      expect(r.out).toContain("  two");
      expect(r.out).toContain("  three");
    } finally {
      Object.assign(slackDeps, saved);
    }
  });
});

describe("the Slack watch and the d cookie", () => {
  test("only someone else's DM, group message or mention goes to the inbox", () => {
    expect(slackToInboxOf({ type: "message", channel: "D1", fromMe: false })).toBe(true);
    expect(slackToInboxOf({ type: "message", channel: "D1", fromMe: true })).toBe(false);
    expect(slackToInboxOf({ type: "message", channel: "C1", fromMe: false, mentionsMe: false })).toBe(false);
    expect(slackToInboxOf({ type: "message", channel: "C1", fromMe: false, mentionsMe: true })).toBe(true);
    expect(slackToInboxOf({ type: "message", channel: "D1", fromMe: false, subtype: "message_changed" })).toBe(false);
  });

  test("the watcher keeps their typing in a DM or group, and their message clears it", () => {
    const at = new Date("2026-11-20T02:00:00Z");
    const later = new Date(at.getTime() + 2_000);
    const dm = { platform: "slack", account: "slackTyping", conversationId: "D0TYPING01" };
    slackTypingOf("slackTyping", { type: "user_typing", channel: "D0TYPING01", user: "U0ADA", fromMe: false }, at);
    slackTypingOf("slackTyping", { type: "user_typing", channel: "D0TYPING01", user: "U0ME", fromMe: true }, at);
    slackTypingOf("slackTyping", { type: "user_typing", channel: "C0TYPING01", user: "U0LINUS", fromMe: false }, at);
    slackTypingOf("slackTyping", { type: "user_typing", channel: "G0TYPING01", user: "U0LINUS", fromMe: false }, at);
    expect(typingNow(dm, later)).toEqual(["U0ADA"]);
    expect(typingNow({ ...dm, conversationId: "C0TYPING01" }, later)).toEqual([]);
    expect(typingNow({ ...dm, conversationId: "G0TYPING01" }, later)).toEqual(["U0LINUS"]);
    slackTypingOf("slackTyping", { type: "message", channel: "D0TYPING01", user: "U0ADA", fromMe: false, text: "ok" }, later);
    expect(typingNow(dm, later)).toEqual([]);
  });

  test("a saved d cookie replaces the old one and keeps the rest", () => {
    const saved = withD([{ name: "d", value: "old" }, { name: "lc", value: "1" }], "xoxdNew") as { name: string; value: string }[];
    expect(saved.filter((c) => c.name === "d").map((c) => c.value)).toEqual(["xoxdNew"]);
    expect(saved.some((c) => c.name === "lc")).toBe(true);
    expect(withD({ x: "1" }, "xoxdNew")).toEqual({ x: "1", d: "xoxdNew" });
  });
});

describe("the hooks on Slack", () => {
  test("a hand-run log slack command is refused and pointed at its MCP tool, the cookie prompt is not", () => {
    expect(liveLogVerdict("Bash", 'log slack send --account slackAccount --chat sam --text "yo"').deny).toContain("rule 163");
    expect(liveLogVerdict("Bash", "bun bin/log.ts slack read --account slackAccount --chat sam").deny).toContain("rule 163");
    expect(liveLogVerdict("Bash", "log slack cookies save --account slackAccount").deny).toBeNull();
  });
});
