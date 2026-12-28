import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { FIVERR_PLATFORM } from "../../fiverr/account/session/index.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "fiverrOne", accountName: "fiverrOne", platform: "FIVERR", cookies: { session: "x".repeat(20) }, proxy: null } as never);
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
    directFiverr: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "fiverrOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log fiverr session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["fiverr", "session", "check", "--account", "fiverrOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "fiverrOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["fiverrOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["fiverr", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("the generated engine answers engineNotBuilt until its client is wired in", () => {
    const dir = mkdtempSync(join(tmpdir(), "fiverrEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ session: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "ping", account: "fiverrOne", platform: "fiverr", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [FIVERR_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "engineNotBuilt" });
  });
});
