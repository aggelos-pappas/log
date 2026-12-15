import { describe, expect, test } from "bun:test";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { GMAIL_PLATFORM } from "../../gmail/account/session/index.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "gmailOne", accountName: "gmailOne", platform: "GMAIL", cookies: Object.fromEntries(GMAIL_PLATFORM.sessionCookies.map((name) => [name, "x".repeat(20)])), proxy: null } as never);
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
    directGmail: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "gmailOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log gmail session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["gmail", "session", "check", "--account", "gmailOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "gmailOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["gmailOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["gmail", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });
});
