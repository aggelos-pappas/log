import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { TELEGRAM_PLATFORM } from "../../telegram/account/session/index.ts";
import { gateDeps } from "../twitter/helpers/voice.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "telegramOne", accountName: "telegramOne", platform: "TELEGRAM", cookies: { session: "x".repeat(20) }, proxy: null, storageOrigins: [{ origin: "https://web.telegram.org", localStorage: [{ name: "account1", value: JSON.stringify({ dcId: 1, dc1_auth_key: "ab".repeat(256) }) }] }] } as never);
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
    directTelegram: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "telegramOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log telegram session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["telegram", "session", "check", "--account", "telegramOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "telegramOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["telegramOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["telegram", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("import sends the account's saved web session to the engine, and records its answer", async () => {
    const r = await run(["telegram", "session", "import", "--account", "telegramOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "telegramOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["telegramOne:import"]);
    expect(r.row.sessionState).toBe("loggedIn");
    expect(r.out).toContain("the session imported and accepted by Telegram");
  });

  test("the engine answers noPlatformSession when the account has none saved", () => {
    const dir = mkdtempSync(join(tmpdir(), "telegramEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ session: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "ping", account: "telegramOne", platform: "telegram", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [TELEGRAM_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "noPlatformSession" });
  });
});

describe("log telegram send", () => {
  test("--followUp tells the gate the owner asked for this message on top of his last one", async () => {
    const gate = gateDeps.gate;
    const gated: Record<string, unknown>[] = [];
    gateDeps.gate = async (_context, send) => {
      gated.push(send as Record<string, unknown>);
      return { ok: false, refused: "held (test)" };
    };
    try {
      const found: PlatformEngineRun = { answer: { ok: true, chat: { id: "user:1", kind: "dm", title: "Robin" } }, refreshed: null };
      for (const extra of [["--followUp"], []]) await run(["telegram", "send", "--account", "telegramOne", "--chat", "Robin", "--text", "yo", ...extra, "--approvedBy", "the owner", "--live"], found);
      expect(gated.map((g) => g.followUp)).toEqual([true, undefined]);
    } finally {
      gateDeps.gate = gate;
    }
  });
});
