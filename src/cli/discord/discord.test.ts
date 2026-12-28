import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { DISCORD_PLATFORM } from "../../discord/account/session/index.ts";
import { runCli } from "../runner/index.ts";
import { attachmentLines, discordDeps, forgetServerLists, discordInboxMessageOf, filesOfStored, storedAttachmentsOf, toInboxOf, ServerTalks, SERVER_TALK_MS, UNTRUSTED_FILE_LINE } from "./index.ts";
import { gateDeps } from "../twitter/helpers/voice.ts";
import { chatEvents } from "../../inbox/store/index.ts";
import { takePending } from "../../inbox/watch/index.ts";
import { backfillThread } from "../twitter/helpers/dms.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "discordOne", accountName: "discordOne", platform: "DISCORD", cookies: [], storageOrigins: [{ origin: "https://discord.com", localStorage: [{ name: "token", value: JSON.stringify("x".repeat(30)) }] }], proxy: null } as never);
  return store;
}

async function run(argv: string[], engine?: PlatformEngineRun, store = fixture()) {
  const out: string[] = [];
  const err: string[] = [];
  const calls: string[] = [];
  const code = await runCli(argv, {
    accounts: store,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    directDiscord: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "discordOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log discord session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["discord", "session", "check", "--account", "discordOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "discordOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["discordOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["discord", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("an account with no Discord token saved is refused before the engine is called", async () => {
    const store = fixture();
    (store.rows.socialAccounts!.find((r) => r.accountName === "discordOne") as unknown as { storageOrigins: unknown }).storageOrigins = [];
    const r = await run(["discord", "session", "check", "--account", "discordOne"], undefined, store);
    expect(r.code).toBe(1);
    expect(r.err).toContain("localStorage token");
    expect(r.calls).toEqual([]);
  });

  test("the engine runs on vendor/endcord and refuses an action it doesn't have, sending nothing", () => {
    const dir = mkdtempSync(join(tmpdir(), "discordEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({}));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "vote", account: "discordOne", platform: "discord", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [DISCORD_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "actionUnknown" });
    const loads = spawnSync(process.env.LOG_PYTHON || "python", ["-c", "import sys; sys.path.insert(0, 'vendor/endcord'); from endcord import discord, gateway; print(discord.Discord.__name__)"], { encoding: "utf8" });
    expect(loads.stdout.trim()).toBe("Discord");
  }, 20_000);
  test("chats lists the account's DMs and groups from the engine", async () => {
    const r = await run(["discord", "chats", "--account", "discordOne"], { answer: { ok: true, loginState: "loggedIn", chats: [{ id: "1000000000000000001", kind: "group", name: "log", members: ["QuietSparrow", "Jon"] }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["discordOne:chats"]);
    expect(r.out).toContain("1000000000000000001  group  log  (QuietSparrow, Jon)");
  });

  test("chats --kind keeps only dms and groups, and --name finds a typo'd name in one call", async () => {
    const chats = [
      { id: "1000000000000000001", kind: "group", name: "build crew", members: ["grace_ships", "linus_k"] },
      { id: "1000000000000000002", kind: "dm", name: "linus_k", members: ["linus_k"] },
      { id: "1000000000000000003", kind: "channel", name: "demo server #general", members: [] },
    ];
    const kinds = await run(["discord", "chats", "--account", "discordOne", "--kind", "dm,group", "--json"], { answer: { ok: true, loginState: "loggedIn", chats }, refreshed: null });
    expect(JSON.parse(kinds.out)).toMatchObject({ of: 3, chats: [{ kind: "group" }, { kind: "dm" }] });
    const named = await run(["discord", "chats", "--account", "discordOne", "--kind", "dm", "--name", "lnius_k"], { answer: { ok: true, loginState: "loggedIn", chats }, refreshed: null });
    expect(named.out).toContain("has 1 of 3 chat(s) matching");
    expect(named.out).toContain("1000000000000000002  dm     linus_k");
    const wrong = await run(["discord", "chats", "--account", "discordOne", "--kind", "server"], { answer: { ok: true, loginState: "loggedIn", chats }, refreshed: null });
    expect(wrong.code).toBe(1);
  });

  test("search reads the server list once and reuses it for the next searches", async () => {
    forgetServerLists();
    const calls: string[] = [];
    const engine = (_account: unknown, spec: { action: string }) => {
      calls.push(spec.action);
      if (spec.action === "servers") return { answer: { ok: true, servers: [{ id: "1000000000000000009", name: "demo server", owner: false }] }, refreshed: null };
      return { answer: { ok: true, serverId: "1000000000000000009", total: 0, messages: [], places: {} }, refreshed: null };
    };
    for (const query of ["ship it", "release"]) {
      const code = await runCli(["discord", "search", "--account", "discordOne", "--server", "demo server", "--query", query], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: engine as never });
      expect(code).toBe(0);
    }
    expect(calls).toEqual(["servers", "search", "search"]);
    forgetServerLists();
  });

  test("search finds words in a DM or group DM by name or id, and takes a server or a chat, never both", async () => {
    const specs: Record<string, unknown>[] = [];
    const out: string[] = [];
    const engine = (_account: unknown, spec: Record<string, unknown>) => {
      specs.push(spec);
      if (spec.action === "chats") return { answer: { ok: true, chats: [{ id: "1000000000000000021", kind: "group", name: "launch crew", members: ["linus_k"] }, { id: "1000000000000000022", kind: "channel", name: "demo server #general", members: [] }] }, refreshed: null };
      return { answer: { ok: true, chatId: "1000000000000000021", total: 1, messages: [{ id: "1000000000000000031", at: "2026-10-26T01:00:00Z", channelId: "1000000000000000021", from: "linus_k", fromId: "7", fromMe: false, replyTo: null, text: "invoice is paid", attachments: [] }], places: {} }, refreshed: null };
    };
    const search = (...flags: string[]) => runCli(["discord", "search", "--account", "discordOne", "--query", "invoice", ...flags], { accounts: fixture(), out: (l) => out.push(l), err: () => {}, directDiscord: engine as never });
    expect(await search("--with", "1000000000000000021")).toBe(0);
    expect(await search("--with", "launch crew")).toBe(0);
    expect(specs.filter((s) => s.action === "search").map((s) => [s.chat, s.server])).toEqual([["1000000000000000021", undefined], ["1000000000000000021", undefined]]);
    expect(out.join("\n")).toContain("invoice is paid");
    specs.length = 0;
    expect(await search()).toBe(1);
    expect(await search("--with", "launch crew", "--server", "demo server")).toBe(1);
    expect(await search("--with", "launch crew", "--channel", "demo server #general")).toBe(1);
    expect(specs).toEqual([]);
  });

  test("send without --live is a dry run and calls nothing", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.calls).toEqual([]);
  });

  test("send --live needs --approvedBy", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "log", "--text", "yo", "--live"]);
    expect(r.code).toBe(1);
    expect(r.calls).toEqual([]);
  });

  test("send --live goes to the engine and Discord's message id decides", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", loginState: "loggedIn", messageId: "1564911647925997649", channelId: "1000000000000000001", timestamp: "2026-10-28T08:00:11Z" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["discordOne:send"]);
    expect(r.out).toContain("sent message 1564911647925997649");
  });
  test("a multi-line send stops the moment they write back, and the rest is held", async () => {
    const saved = { ...discordDeps };
    let checks = 0;
    discordDeps.wait = async () => {};
    discordDeps.now = () => "2026-11-03T19:23:36.000Z";
    discordDeps.incoming = (account, channel, since) => {
      checks++;
      expect([account, channel, since]).toEqual(["discordOne", "1481513072660185149", "2026-11-03T19:23:36.000Z"]);
      return checks < 2 ? [] : [{ platform: "discord", account, conversationId: channel, with: "x", text: "is this ai", at: "2026-11-03T19:24:13.300Z", box: "dm", seenAt: "2026-11-03T19:24:13.865Z" }];
    };
    try {
      const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "one\ntwo\nthree\nfour", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1481513072660185149", timestamp: "t" }, refreshed: null });
      expect(r.code).toBe(1);
      expect(r.calls).toEqual(["discordOne:send", "discordOne:send"]);
      expect(r.out).toContain(">>> INTERRUPTED");
      expect(r.out).toContain('"is this ai"');
      expect(r.out).toContain("not sent: three");
      expect(r.out).toContain("not sent: four");
    } finally {
      Object.assign(discordDeps, saved);
    }
  });

  test("a message they write while a line is still being typed stops that line before it posts", async () => {
    const saved = { ...discordDeps };
    discordDeps.wait = async () => {};
    discordDeps.incoming = () => [];
    discordDeps.mark = () => ({ log: "watch.log", offset: 10 });
    try {
      const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "one\ntwo", "--approvedBy", "the owner", "--live"], { answer: { ok: false, code: "chatMovedOn", detail: "they wrote while this was being typed, so it wasn't sent: chat 1481513072660185149 · x · 3: oops wrong one", loginState: "loggedIn", event: "held" }, refreshed: null });
      expect(r.code).toBe(1);
      expect(r.calls).toEqual(["discordOne:send"]);
      expect(r.out).toContain(">>> INTERRUPTED");
      expect(r.out).toContain("0 of 2 sent");
      expect(r.out).toContain("oops wrong one");
      expect(r.out).toContain("not sent: one");
    } finally {
      Object.assign(discordDeps, saved);
    }
  });

  test("a line waits while they are typing, then goes out once they stop", async () => {
    const saved = { ...discordDeps };
    let waits = 0;
    discordDeps.wait = async () => void waits++;
    discordDeps.now = () => "2026-11-03T19:23:36.000Z";
    discordDeps.incoming = () => [];
    discordDeps.typing = () => (waits >= 1 && waits < 4 ? ["7"] : []);
    try {
      const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "one\ntwo", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1481513072660185149", at: "2026-11-03T19:24:13.300Z" }, refreshed: null });
      expect(r.code).toBe(0);
      expect(r.calls).toEqual(["discordOne:send", "discordOne:send"]);
      expect(waits).toBeGreaterThan(1);
    } finally {
      Object.assign(discordDeps, saved);
    }
  });

  test("still typing at the limit holds the rest and says so", async () => {
    const saved = { ...discordDeps };
    let waits = 0;
    discordDeps.wait = async () => void waits++;
    discordDeps.now = () => "2026-11-03T19:23:36.000Z";
    discordDeps.incoming = () => [];
    discordDeps.typing = () => (waits ? ["7"] : []);
    try {
      const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "one\ntwo\nthree", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1481513072660185149", at: "2026-11-03T19:24:13.300Z" }, refreshed: null });
      expect(r.code).toBe(1);
      expect(r.calls).toEqual(["discordOne:send"]);
      expect(r.out).toContain(">>> STILL TYPING");
      expect(r.out).toContain("  two");
    } finally {
      Object.assign(discordDeps, saved);
    }
  });

  test("--followUp tells the gate the owner asked for this message on top of his own last one", async () => {
    const saved = { ...discordDeps };
    discordDeps.wait = async () => {};
    discordDeps.incoming = () => [];
    const gate = gateDeps.gate;
    const gated: Record<string, unknown>[] = [];
    gateDeps.gate = async (_context, send) => {
      gated.push(send as Record<string, unknown>);
      return { ok: true, line: "voice gate: passed (test)" };
    };
    try {
      await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "one", "--followUp", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1481513072660185149", timestamp: "t" }, refreshed: null });
      await run(["discord", "send", "--account", "discordOne", "--channel", "1481513072660185149", "--text", "two", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "2", channelId: "1481513072660185149", timestamp: "t" }, refreshed: null });
      expect(gated[0]).toMatchObject({ followUp: true });
      expect(gated[1].followUp).toBeUndefined();
    } finally {
      gateDeps.gate = gate;
      Object.assign(discordDeps, saved);
    }
  });

  test("delete without --live reads the messages and deletes nothing", async () => {
    const r = await run(["discord", "delete", "--account", "discordOne", "--channel", "1434928149904228392", "--message", "1566872902840619151,1566872961531777095"], { answer: { ok: true, loginState: "loggedIn", messages: [{ id: "1566872902840619151", fromMe: true, text: "lad im skint again" }, { id: "1566872961531777095", fromMe: false, text: "theirs" }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["discordOne:read"]);
    expect(r.out).toContain("1566872902840619151  would delete: lad im skint again");
    expect(r.out).toContain("1566872961531777095  refused, someone else sent it");
    expect(r.out).toContain("Nothing was deleted");
  });

  test("delete --live needs --approvedBy and takes only message ids", async () => {
    expect((await run(["discord", "delete", "--account", "discordOne", "--channel", "1434928149904228392", "--message", "1566872902840619151", "--live"])).calls).toEqual([]);
    const bad = await run(["discord", "delete", "--account", "discordOne", "--channel", "1434928149904228392", "--message", "skint"]);
    expect(bad.code).not.toBe(0);
    expect(bad.err).toContain("messageInvalid");
    expect(bad.calls).toEqual([]);
  });

  test("delete --live deletes each id through the engine and stops at the first refusal", async () => {
    const wait = discordDeps.wait;
    discordDeps.wait = async () => {};
    const store = fixture();
    const calls: string[] = [];
    const out: string[] = [];
    const answers: PlatformEngineRun["answer"][] = [{ ok: true, event: "deleted", loginState: "loggedIn", messageId: "1566872902840619151", content: "lad im skint again" }, { ok: false, code: "notOwnMessage", detail: "someone else's" }];
    const code = await runCli(["discord", "delete", "--account", "discordOne", "--channel", "1434928149904228392", "--message", "1566872902840619151,1566872961531777095,1566873006607966331", "--approvedBy", "the owner", "--live"], {
      accounts: store,
      out: (l) => out.push(l),
      err: () => {},
      directDiscord: (_account, spec) => {
        calls.push(`${spec.action}:${spec.message}:${spec.live}`);
        return { answer: answers.shift() ?? { ok: false, code: "notExpected" }, refreshed: null };
      },
    }).finally(() => {
      discordDeps.wait = wait;
    });
    expect(code).toBe(1);
    expect(calls).toEqual(["delete:1566872902840619151:true", "delete:1566872961531777095:true"]);
    expect(out.join("\n")).toContain("1 of 3 deleted, then notOwnMessage");
  });

  test("send finds the chat the way the owner says it, then sends by its id", async () => {
    const store = fixture();
    const sent: unknown[] = [];
    const code = await runCli(["discord", "send", "--account", "discordOne", "--channel", "the log community group chat", "--text", "yo", "--approvedBy", "the owner", "--live"], {
      accounts: store,
      out: () => {},
      err: () => {},
      directDiscord: (_account, spec) => {
        sent.push(spec);
        if (spec.action === "chats") return { answer: { ok: true, chats: [{ id: "1000000000000000001", kind: "group", name: "log", members: ["Jon"] }, { id: "1555254123148873869", kind: "dm", name: null, members: ["Jinny"] }] }, refreshed: null };
        return { answer: { ok: true, event: "sent", messageId: "1", channelId: String(spec.channel), timestamp: "t" }, refreshed: null };
      },
    });
    expect(code).toBe(0);
    expect(sent).toMatchObject([{ action: "chats" }, { action: "send", channel: "1000000000000000001" }]);
  });
  test("send --userId opens the DM by the person's id first, then sends into it", async () => {
    const sent: { action?: string; user?: string; channel?: string }[] = [];
    const code = await runCli(["discord", "send", "--account", "discordOne", "--userId", "1000000000000000777", "--text", "yo", "--asOne", "--overGate", "--approvedBy", "the owner", "--live"], {
      accounts: fixture(),
      out: () => {},
      err: () => {},
      directDiscord: (_account, spec) => {
        sent.push(spec as never);
        if (spec.action === "openDm") return { answer: { ok: true, event: "opened", channelId: "1000000000000000888", userId: "1000000000000000777", username: "jon" }, refreshed: null };
        if (spec.action === "read") return { answer: { ok: true, messages: [] }, refreshed: null };
        return { answer: { ok: true, event: "sent", messageId: "1", channelId: String(spec.channel), timestamp: "t" }, refreshed: null };
      },
    });
    expect(code).toBe(0);
    expect(sent[0]).toMatchObject({ action: "openDm", user: "1000000000000000777" });
    expect(sent.find((s) => s.action === "send")).toMatchObject({ channel: "1000000000000000888" });
  });
  test("send --userId without --live opens nothing; --channel and --userId together are refused", async () => {
    const called: unknown[] = [];
    const dry = await runCli(["discord", "send", "--account", "discordOne", "--userId", "1000000000000000777", "--text", "yo"], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: (_a, spec) => { called.push(spec); return { answer: { ok: true }, refreshed: null }; } });
    expect(dry).toBe(0);
    expect(called).toEqual([]);
    const both = await runCli(["discord", "send", "--account", "discordOne", "--userId", "1000000000000000777", "--channel", "log", "--text", "yo"], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: (_a, spec) => { called.push(spec); return { answer: { ok: true }, refreshed: null }; } });
    expect(both).toBe(1);
    expect(called).toEqual([]);
  });
  test("friend without --live calls nothing, --live needs --approvedBy, and the first refusal stops the run", async () => {
    const wait = discordDeps.wait;
    discordDeps.wait = async () => {};
    const called: { action?: string; user?: string }[] = [];
    try {
      const dry = await runCli(["discord", "friend", "--account", "discordOne", "--userId", "1000000000000000777"], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: (_a, spec) => { called.push(spec as never); return { answer: { ok: true }, refreshed: null }; } });
      expect(dry).toBe(0);
      expect(called).toEqual([]);
      const unapproved = await runCli(["discord", "friend", "--account", "discordOne", "--userId", "1000000000000000777", "--live"], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: (_a, spec) => { called.push(spec as never); return { answer: { ok: true }, refreshed: null }; } });
      expect(unapproved).toBe(1);
      expect(called).toEqual([]);
      const live = await runCli(["discord", "friend", "--account", "discordOne", "--userId", "1000000000000000777,1000000000000000778,1000000000000000779", "--approvedBy", "the owner", "--live"], {
        accounts: fixture(),
        out: () => {},
        err: () => {},
        directDiscord: (_a, spec) => {
          called.push(spec as never);
          return spec.user === "1000000000000000778" ? { answer: { ok: false, code: "captchaRequired", detail: "captcha" }, refreshed: null } : { answer: { ok: true, event: "sent", mode: "friend", userId: String(spec.user) }, refreshed: null };
        },
      });
      expect(live).toBe(1);
      expect(called.map((c) => c.user)).toEqual(["1000000000000000777", "1000000000000000778"]);
    } finally {
      discordDeps.wait = wait;
    }
  });
  test("every line after the first goes as a continuation, so the governor doesn't stack its own gap on the line gap", async () => {
    const wait = discordDeps.wait;
    discordDeps.wait = async () => {};
    const sent: Record<string, unknown>[] = [];
    try {
      const code = await runCli(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "first line here\nsecond line here", "--approvedBy", "the owner", "--live"], {
        accounts: fixture(),
        out: () => {},
        err: () => {},
        directDiscord: (_account, spec) => {
          sent.push(spec);
          return { answer: { ok: true, event: "sent", messageId: String(sent.length), channelId: String(spec.channel), timestamp: "t" }, refreshed: null };
        },
      });
      expect(code).toBe(0);
    } finally {
      discordDeps.wait = wait;
    }
    const sends = sent.filter((s) => s.action === "send");
    expect(sends).toHaveLength(2);
    expect(sends[0].continuesSend).toBeUndefined();
    expect(sends[1].continuesSend).toBe(true);
  });

  test("--file goes on the last message only, and a file outside OUTBOX is refused before anything is sent", async () => {
    const wait = discordDeps.wait;
    const outbox = process.env.LOG_OUTBOX;
    const dir = mkdtempSync(join(tmpdir(), "outbox"));
    const guide = join(dir, "GUIDE.md");
    writeFileSync(guide, "# guide");
    const stray = join(mkdtempSync(join(tmpdir(), "stray")), "secret.md");
    writeFileSync(stray, "no");
    discordDeps.wait = async () => {};
    process.env.LOG_OUTBOX = dir;
    const sent: Record<string, unknown>[] = [];
    const engine = (_account: unknown, spec: Record<string, unknown>) => {
      sent.push(spec);
      return { answer: { ok: true, event: "sent", messageId: String(sent.length), channelId: String(spec.channel), timestamp: "t" }, refreshed: null };
    };
    try {
      const gated: Record<string, unknown>[] = [];
      const gate = gateDeps.gate;
      gateDeps.gate = async (_context, send) => {
        gated.push(send as Record<string, unknown>);
        return { ok: true, line: "brief gate: passed (test)" };
      };
      const code = await runCli(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "here is the guide\nhave a read", "--file", guide, "--brief", "--approvedBy", "the owner", "--live"], { accounts: fixture(), out: () => {}, err: () => {}, directDiscord: engine as never }).finally(() => {
        gateDeps.gate = gate;
      });
      expect(code).toBe(0);
      expect(gated[0]).toMatchObject({ brief: true, files: [guide] });
      const sends = sent.filter((s) => s.action === "send");
      expect(sends[0].files).toBeUndefined();
      expect(sends[1].files).toEqual([guide]);
      sent.length = 0;
      const out: string[] = [];
      const refused = await runCli(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "here", "--file", stray, "--approvedBy", "the owner", "--live"], { accounts: fixture(), out: (l) => out.push(l), err: (l) => out.push(l), directDiscord: engine as never });
      expect(refused).toBe(2);
      expect(out.join("\n")).toContain("fileRefused");
      expect(sent).toHaveLength(0);
    } finally {
      discordDeps.wait = wait;
      if (outbox === undefined) delete process.env.LOG_OUTBOX;
      else process.env.LOG_OUTBOX = outbox;
    }
  });

  test("watch prints each message Discord pushes, only the chat asked for, and polls nothing", async () => {
    const err: string[] = [];
    const out: string[] = [];
    const code = await runCli(["discord", "watch", "--account", "discordOne", "--channel", "1316963626611118161", "--seconds", "30"], {
      accounts: fixture(),
      out: (l) => out.push(l),
      err: (l) => err.push(l),
      directDiscord: () => ({ answer: { ok: false, code: "notExpected" }, refreshed: null }),
      directDiscordLive: async (_account, spec, onLive) => {
        expect(spec).toMatchObject({ action: "watch", seconds: 30 });
        onLive({ kind: "open", at: "08:41:44Z", detail: "open" });
        onLive({ kind: "message", channelId: "1316963626611118161", guildId: "1", id: "2", at: "08:43:11Z", from: "VIBE BOT", bot: true, fromMe: false, replyTo: "1", replyFrom: "Jon", replyText: "how many leads", text: "qualified opportunities delivered" });
        onLive({ kind: "message", channelId: "999999999999999999", id: "3", from: "someone", text: "elsewhere" });
        return { answer: { ok: true, messages: 2, seconds: 30 }, refreshed: null };
      },
    });
    expect(code).toBe(0);
    expect(err.join("\n")).toContain('VIBE BOT [bot] replying to Jon: "how many leads" · 2: qualified opportunities delivered');
    expect(err.join("\n")).not.toContain("elsewhere");
    expect(out.join("\n")).toContain("1 message(s) pushed in 30 s, nothing polled");
  });

  test("read shows a channel's messages after ours", async () => {
    const r = await run(["discord", "read", "--account", "discordOne", "--channel", "1316963626611118161", "--after", "1"], { answer: { ok: true, channelId: "1316963626611118161", messages: [{ id: "2", at: "08:37:46Z", from: "VIBE BOT", bot: true, fromMe: false, replyTo: "1", replyFrom: "Jon", replyText: "what am i building", text: "you are building ListeningKit", embeds: [] }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["discordOne:read"]);
    expect(r.out).toContain('VIBE BOT [bot] replying to Jon: "what am i building"');
  });
  test("only DMs, groups, mentions and replies to the account go to the inbox, never a bot's Thinking...", () => {
    expect(toInboxOf({ kind: "message", channelId: "1", text: "hey" })).toBe(true);
    expect(toInboxOf({ kind: "message", channelId: "1", guildId: "9", text: "weidian link" })).toBe(false);
    expect(toInboxOf({ kind: "message", channelId: "1", guildId: "9", mentionsMe: true, text: "yo" })).toBe(true);
    expect(toInboxOf({ kind: "message", channelId: "1", guildId: "9", repliesToMe: true, bot: true, text: "Thinking..." })).toBe(false);
    expect(toInboxOf({ kind: "message", channelId: "1", guildId: "9", repliesToMe: true, bot: true, text: "look beyond x" })).toBe(true);
    expect(toInboxOf({ kind: "message", channelId: "1", fromMe: true, text: "mine" })).toBe(false);
  });
});

describe("a server channel conversation reaches the inbox past its mentions", () => {
  test("someone who replied to the account, then wrote on without a mention, still goes to the inbox for 30 minutes", () => {
    const talks = new ServerTalks();
    const reply = { kind: "message", channelId: "1", guildId: "9", id: "10", fromId: "77", repliesToMe: true, text: "industrial field" };
    talks.see(reply, 0);
    const on = { kind: "message", channelId: "1", guildId: "9", id: "11", fromId: "77", text: "many people havent adapted yet" };
    expect(toInboxOf(on, { with: (e: Record<string, unknown>) => talks.with(e, 60_000) } as ServerTalks)).toBe(true);
    expect(talks.with(on, SERVER_TALK_MS + 1)).toBe(false);
    expect(talks.with({ ...on, fromId: "88" }, 60_000)).toBe(false);
    expect(talks.with({ ...on, channelId: "2" }, 60_000)).toBe(false);
  });
  test("someone the owner replied to or tagged counts too, a bot never", () => {
    const talks = new ServerTalks();
    talks.see({ kind: "message", channelId: "1", guildId: "9", id: "20", fromId: "55", text: "pumps" }, 0);
    talks.see({ kind: "message", channelId: "1", guildId: "9", id: "21", fromId: "me", fromMe: true, replyTo: "20", text: "nice" }, 0);
    talks.see({ kind: "message", channelId: "1", guildId: "9", id: "22", fromId: "me", fromMe: true, text: "<@123456789012345678> yo" }, 0);
    expect(talks.with({ kind: "message", channelId: "1", guildId: "9", fromId: "55", text: "x" }, 1000)).toBe(true);
    expect(talks.with({ kind: "message", channelId: "1", guildId: "9", fromId: "123456789012345678", text: "x" }, 1000)).toBe(true);
    expect(talks.with({ kind: "message", channelId: "1", guildId: "9", fromId: "55", bot: true, text: "x" }, 1000)).toBe(false);
  });
});

describe("log discord send reads the copy for AI artifacts (rule 111)", () => {
  test("copy with a zero-width character is refused with aiArtifacts and nothing is called, even with --live", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo​ what's up", "--approvedBy", "the owner", "--live"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1000000000000000001", timestamp: "t" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("aiArtifacts");
    expect(r.calls).toEqual([]);
  });

  test("a dry run is refused the same way", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo​"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("aiArtifacts");
  });

  test("clean copy carries its reading in the dry run, its --json and the log line", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ dryRun: true, watermark: { level: "clean", statistical: "unknown" } });
    expect(r.err).toContain("discordOne: watermark clean");
    const plain = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo"]);
    expect(plain.out).toContain("watermark clean");
  });

  test("a live send logs the reading and carries it in --json", async () => {
    const r = await run(["discord", "send", "--account", "discordOne", "--channel", "1000000000000000001", "--text", "yo", "--approvedBy", "the owner", "--live", "--json"], { answer: { ok: true, event: "sent", messageId: "1", channelId: "1000000000000000001", timestamp: "t" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ watermark: { level: "clean" } });
    expect(r.err).toContain("discordOne: watermark clean");
  });
});

const REFUSAL_SCRIPT = `
import json, sys, types
sys.path.insert(0, "python")
fake = types.ModuleType("endcord.message")
fake.prepare_messages = lambda raw: raw
sys.modules["endcord"] = types.ModuleType("endcord")
sys.modules["endcord.message"] = fake
from discordApi import engine
engine.time.sleep = lambda s: None

def msg(i):
    return {"id": str(i), "timestamp": "t", "username": "u", "global_name": "U", "user_id": "2", "content": "m" + str(i)}

class Fake:
    my_id = "1"
    header = {}
    def __init__(self, answers):
        self.answers = answers
        self.calls = []
    def request(self, method, path, body, header):
        self.calls.append(path)
        return self.answers.pop(0)

DMS = json.dumps([{"id": c, "type": 1, "name": None, "recipients": [{"id": "9", "username": "p" + c, "global_name": None}]} for c in ("10", "20", "30")]).encode()

def run(answers, call):
    client = Fake(answers)
    engine.open_client = lambda token: (client, None)
    return {"answer": call(), "calls": client.calls}

out = {
    "export429": run([(DMS, 200), (json.dumps([msg(1)]).encode(), 200), (b'{"message": "You are being rate limited.", "retry_after": 3}', 429)], lambda: engine.export_of("t", 200, 0)),
    "exportDrop": run([(DMS, 200), (None, None), (json.dumps([msg(2)]).encode(), 200), (json.dumps([msg(3)]).encode(), 200)], lambda: engine.export_of("t", 200, 0)),
    "export403": run([(DMS, 200), (b'{"message": "Missing Access"}', 403)], lambda: engine.export_of("t", 200, 0)),
    "exportClosed": run([(DMS, 200), (b'{"message": "Missing Access", "code": 50001}', 403), (json.dumps([msg(2)]).encode(), 200), (json.dumps([msg(3)]).encode(), 200)], lambda: engine.export_of("t", 200, 0)),
    "readClosed": run([(b'{"message": "Missing Access", "code": 50001}', 403)], lambda: engine.read_of("t", "10", 20, None)),
    "readAfter": run([(json.dumps([msg(i) for i in range(200, 100, -1)]).encode(), 200), (json.dumps([msg(i) for i in range(250, 200, -1)]).encode(), 200)], lambda: engine.read_of("t", "10", 150, "100")),
    "readBefore": run([(json.dumps([msg(i) for i in range(99, 89, -1)]).encode(), 200)], lambda: engine.read_of("t", "10", 10, None, None, "100")),
    "chats429": run([(b"{}", 429)], lambda: engine.chats_of("t")),
    "send429": run([(b"{}", 429)], lambda: engine.send_of("t", "jinny", "yo")),
    "read429": run([(json.dumps([msg(i) for i in range(100)]).encode(), 200), (b"{}", 429)], lambda: engine.read_of("t", "10", 300, None)),
}
print(json.dumps(out))
`;

describe("the Discord engine stops the whole read on a refusal (rule 94)", () => {
  const python = spawnSync(process.env.LOG_PYTHON || "python", ["-c", REFUSAL_SCRIPT], { encoding: "utf8" });
  const got = python.error || python.status !== 0 ? null : JSON.parse(python.stdout.trim().split("\n").pop()!);
  test("the script ran", () => {
    if (python.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(python.stderr.includes("Traceback")).toBe(false);
    expect(got).not.toBeNull();
  });

  test("a 429 on one conversation stops the export there, keeps what was read and reads nothing more", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    const { answer, calls } = got.export429;
    expect(calls).toHaveLength(3);
    expect(answer).toMatchObject({ ok: false, code: "rateLimited", httpStatus: 429, event: "throttled", stopped: { conversationId: "20", httpStatus: 429, read: 0, conversationsLeft: 1 } });
    expect(answer.detail).toContain("channel 20");
    expect(answer.stopped.answer).toContain("rate limited");
    expect(answer.conversations.map((c: { id: string }) => c.id)).toEqual(["10", "20"]);
    expect(answer.conversations[0].messages).toHaveLength(1);
  });

  test("any other refusal stops it the same way", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    expect(got.export403.calls).toHaveLength(2);
    expect(got.export403.answer).toMatchObject({ ok: false, code: "platformError", httpStatus: 403, stopped: { conversationId: "10" } });
  });

  test("one chat the account can't read any more is skipped, and the rest are read", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    expect(got.exportClosed.answer).toMatchObject({ ok: true, problems: [{ id: "10" }] });
    expect(got.exportClosed.answer.conversations.map((c: { messages: unknown[] }) => c.messages.length)).toEqual([0, 1, 1]);
    expect(got.readClosed.answer).toMatchObject({ ok: false, code: "chatClosed", loginState: "loggedIn" });
  });

  test("after reads forward from a message, before reads back from it, both oldest first", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    const ids = (answer: { messages: { id: string }[] }) => answer.messages.map((m) => Number(m.id));
    expect(got.readAfter.calls.map((c: string) => c.split("?")[1])).toEqual(["limit=100&after=100", "limit=50&after=200"]);
    expect(ids(got.readAfter.answer)).toEqual(Array.from({ length: 150 }, (_, i) => 101 + i));
    expect(got.readBefore.calls[0]).toContain("limit=10&before=100");
    expect(ids(got.readBefore.answer)).toEqual(Array.from({ length: 10 }, (_, i) => 90 + i));
  });

  test("a network drop is not a refusal: that conversation is noted and the next is read", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    expect(got.exportDrop.calls).toHaveLength(4);
    expect(got.exportDrop.answer).toMatchObject({ ok: true, problems: [{ id: "10" }] });
    expect(got.exportDrop.answer.conversations).toHaveLength(3);
  });

  test("a 429 on the chat list stops chats and send before anything else", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    expect(got.chats429).toMatchObject({ calls: [expect.any(String)], answer: { ok: false, code: "rateLimited", event: "throttled" } });
    expect(got.send429).toMatchObject({ calls: [expect.any(String)], answer: { ok: false, code: "rateLimited", event: "throttled" } });
  });

  test("a 429 while paging a read keeps the page read, pauses the account and asks for nothing more", () => {
    if (!got) throw new Error("Python did not run: set LOG_PYTHON");
    expect(got.read429.calls).toHaveLength(2);
    expect(got.read429.answer).toMatchObject({ ok: true, httpStatus: 429, event: "throttled" });
    expect(got.read429.answer.messages).toHaveLength(100);
  });
});

describe("reads keep the chat's history in the .db as backfill, for the gate inside a send", () => {
  test("a Discord read stores each message once, and none of it shows as new", async () => {
    const channel = String(1500000000000000000n + BigInt(Date.now()));
    const answer = { ok: true, channelId: channel, messages: [{ id: "11", at: "2026-11-03T13:29:00Z", from: "handle_r1", bot: false, fromMe: false, replyTo: null, text: "Tmrw i will", embeds: [] }, { id: "12", at: "2026-11-03T13:30:00Z", from: "me", bot: false, fromMe: true, replyTo: null, text: "sound lad", embeds: [] }] };
    await run(["discord", "read", "--account", "discordOne", "--channel", channel], { answer, refreshed: null });
    await run(["discord", "read", "--account", "discordOne", "--channel", channel], { answer, refreshed: null });
    expect(chatEvents("discord", "discordOne", (id) => id === channel).map((e) => [e.type, e.text, e.source])).toEqual([["message", "Tmrw i will", "backfill"], ["ownMessage", "sound lad", "backfill"]]);
    expect(takePending().filter((m) => m.conversationId === channel)).toEqual([]);
  });

  test("an X thread read stores each message under its own conversation", () => {
    const conversation = `1974596626342686720:${Date.now()}`;
    const messages = [{ id: "a", conversationId: conversation, time: "2026-11-04T01:53:30Z", senderId: "2084617266310909952", text: "im in ecom rn" }, { id: "b", conversationId: conversation, time: "2026-11-04T01:54:00Z", senderId: "1974596626342686720", text: "yeah", fromMe: true }];
    expect(backfillThread("xAccount", messages, new Date())).toBe(2);
    expect(backfillThread("xAccount", messages, new Date())).toBe(0);
    expect(chatEvents("twitter", "xAccount", (id) => id === conversation).map((e) => [e.type, e.withWho])).toEqual([["message", "2084617266310909952"], ["ownMessage", "me"]]);
  });
});

describe("a Discord image is shown with where it was saved", () => {
  test("a read prints each image with its local path, and other files as attachments", () => {
    const lines = attachmentLines({ attachments: [{ name: "shot.png", type: "image/png" }, { name: "deck.pdf" }], images: [{ name: "shot.png", type: "image/png", path: "C:/media/1_shot.png" }] });
    expect(lines).toEqual(["    [image] shot.png: C:/media/1_shot.png", "    [attachment] deck.pdf"]);
    expect(attachmentLines({ attachments: [{ name: "a.jpg", type: "image/jpeg" }], images: [{ name: "a.jpg", error: "Discord's CDN didn't send the file" }] })).toEqual(["    [image] a.jpg (not saved: Discord's CDN didn't send the file)"]);
  });

  test("what a read stores keeps the saved path of each image", () => {
    const stored = storedAttachmentsOf({ id: "1", at: "t", from: "k", bot: false, fromMe: false, replyTo: null, text: "", embeds: [], attachments: [{ name: "shot.png", type: "image/png", url: "https://cdn" }, { name: "deck.pdf", url: "https://cdn2" }], images: [{ name: "shot.png", type: "image/png", path: "C:/media/1_shot.png" }] });
    expect(stored).toEqual([{ name: "shot.png", type: "image/png", path: "C:/media/1_shot.png" }, { name: "deck.pdf" }]);
  });

  test("the inbox keeps the watch's saved image path and the message id", () => {
    const m = discordInboxMessageOf("acct", { kind: "message", channelId: "c", id: "77", from: "Kira", text: "", at: "2026-11-07T11:00:00Z", attachments: [{ name: "shot.png", type: "image/png", url: "https://cdn", path: "C:/media/77_shot.png" }] }, new Date("2026-11-07T11:00:01Z"));
    expect(m.id).toBe("77");
    expect(m.attachments).toEqual([{ name: "shot.png", type: "image/png", path: "C:/media/77_shot.png" }]);
  });
});

describe("a file someone sends is shown only when it was safe to keep", () => {
  test("a saved text file shows its path and its text as untrusted data; a refused file says why", () => {
    const lines = attachmentLines({ attachments: [{ name: "leads.tsv" }, { name: "setup.exe" }], files: [{ name: "leads.tsv", path: "C:/media/9_leads.tsv", preview: "name\temail\nKelli\tk@x.com" }, { name: "setup.exe", error: "not a type log opens, so it wasn't downloaded" }] });
    expect(lines).toEqual(["    [file] leads.tsv: C:/media/9_leads.tsv", `      ${UNTRUSTED_FILE_LINE}`, "      | name\temail", "      | Kelli\tk@x.com", "    [file] setup.exe (not saved: not a type log opens, so it wasn't downloaded)"]);
  });

  test("what the .db kept is shown the same way, reading the saved copy for its preview", () => {
    const files = filesOfStored([{ name: "shot.png", type: "image/png", path: "a.png" }, { name: "leads.tsv", path: "C:/media/9_leads.tsv" }, { name: "v.ogg", type: "audio/ogg" }], () => "row1");
    expect(files).toEqual([{ name: "leads.tsv", path: "C:/media/9_leads.tsv", preview: "row1" }]);
    expect(storedAttachmentsOf({ id: "1", at: "t", from: "k", bot: false, fromMe: false, replyTo: null, text: "", embeds: [], attachments: [{ name: "leads.tsv", url: "https://cdn" }], files: [{ name: "leads.tsv", path: "C:/media/9_leads.tsv", preview: "row1" }] })).toEqual([{ name: "leads.tsv", path: "C:/media/9_leads.tsv" }]);
  });
});

describe("reads and sends are paced on their own clocks (the owner: we're not achieving p99)", () => {
  const python = process.env.LOG_PYTHON || "python";
  const script = `import sys, json, tempfile, random
sys.path.insert(0, "python"); sys.path.insert(0, "vendor/fbk/src")
from platformKit import engine
from dataclasses import replace
from governor import RequestGovernor
t = [1000.0]
slept = []
def gov(**kw):
    g = engine.governor_for(tempfile.mkdtemp(), "acct", 120, **kw)
    paced = RequestGovernor(config=replace(g.config, quiet_hours="0-24", warmup_requests=0), sleeper=lambda s: (slept.append(round(s, 2)), t.__setitem__(0, t[0] + s)), clock=lambda: t[0])
    paced._rng = random.Random(7)
    return paced
read = gov(read=True)
read.before_request(is_mutation=False, quiet=True)
read.before_request(is_mutation=False, quiet=True)
reads = list(slept); slept.clear()
send = gov()
send.state.last_mutation_ts = 1000.0 - 600
send.state.last_request_ts = t[0]
send.before_request(is_mutation=True, quiet=True)
first_send = list(slept); slept.clear()
send.before_request(is_mutation=True, quiet=True)
print(json.dumps({"read": read.config.mean_gap_s, "readFloor": read.config.min_gap_s, "reads": reads, "firstSend": first_send, "secondSend": slept}))`;
  const run = spawnSync(python, ["-c", script], { encoding: "utf8" });
  test("a read waits about 1.6 s at most on average, never the send's 12 s", () => {
    if (run.error || run.status !== 0) throw new Error(run.stderr);
    const got = JSON.parse(run.stdout.trim().split("\n").pop()!);
    expect(got.read).toBe(1.6);
    expect(got.readFloor).toBe(0.8);
    expect(got.reads.every((s: number) => s < 8)).toBe(true);
  });
  test("a send right after a read or a catch-up call doesn't wait when the last send was minutes ago, and two sends are still spaced", () => {
    const got = JSON.parse(run.stdout.trim().split("\n").pop()!);
    expect(got.firstSend).toEqual([]);
    expect(got.secondSend.length).toBe(1);
    expect(got.secondSend[0]).toBeGreaterThanOrEqual(4);
  });
});
