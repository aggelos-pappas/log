import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CommandContext } from "../../cli/runner/types.ts";
import { signInConsoleAccount } from "./client.ts";
import { browserCookies, browserIdentityOf } from "./helpers/browserImport.ts";

type Row = { id: string; platform: string; accountName: string; cookies?: Record<string, string> };

function world(answer: Record<string, unknown>, rows: Row[] = []) {
  const pinged: Record<string, string>[] = [];
  const created: Record<string, unknown>[] = [];
  const updated: [string, Record<string, unknown>][] = [];
  const ping = (account: { cookies?: Record<string, string> }) => { pinged.push(account.cookies ?? {}); return { answer } };
  const context = {
    directInstagram: ping,
    directLinkedin: ping,
    accounts: {
      list: async () => rows,
      create: async (_: string, data: Record<string, unknown>) => { created.push(data); return data },
      update: async (_: string, id: string, data: Record<string, unknown>) => { updated.push([id, data]); return data },
    },
  } as unknown as CommandContext;
  return { context, pinged, created, updated };
}

const cookies = JSON.stringify([{ name: "sessionid", value: "s1" }, { name: "csrftoken", value: "c1" }]);

describe("a session the browser was already signed in with", () => {
  test("is checked with the platform, named by its answer and saved as a new account", async () => {
    const { context, pinged, created } = world({ ok: true, loginState: "loggedIn", username: "sam.k" });
    const answer = await signInConsoleAccount({ platform: "instagram", method: "cookies", account: "browser", cookies, source: "browser" }, {}, { importContext: async () => context });
    expect(pinged).toEqual([{ sessionid: "s1", csrftoken: "c1" }]);
    expect(answer).toMatchObject({ signedIn: true, detail: "sam.k is connected" });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ accountName: "sam.k", platform: "INSTAGRAM", sessionState: "loggedIn", cookies: { sessionid: "s1", csrftoken: "c1" } });
  });

  test("refreshes the account it already has instead of adding another", async () => {
    const { context, created, updated } = world({ ok: true, loginState: "loggedIn", screenName: "SamK" }, [{ id: "r1", platform: "LINKEDIN", accountName: "samk" }]);
    await signInConsoleAccount({ platform: "linkedin", method: "cookies", account: "browser", cookies, source: "browser" }, {}, { importContext: async () => context });
    expect(created).toHaveLength(0);
    expect(updated.map(([id]) => id)).toEqual(["r1"]);
  });

  test("a session the platform turns down saves nothing", async () => {
    const { context, created, updated } = world({ ok: false, loginState: "loggedOut", detail: "session expired" });
    const answer = await signInConsoleAccount({ platform: "instagram", method: "cookies", account: "browser", cookies, source: "browser" }, {}, { importContext: async () => context });
    expect(answer).toMatchObject({ signedIn: false, detail: "session expired" });
    expect(created.length + updated.length).toBe(0);
  });

  test("a platform the browser can't hand over, or no cookies, is refused", async () => {
    const { context } = world({ ok: true, loginState: "loggedIn", username: "sam" });
    await expect(signInConsoleAccount({ platform: "facebook", method: "cookies", account: "browser", cookies, source: "browser" }, {}, { importContext: async () => context })).rejects.toThrow("cookieSignInUnavailable");
    expect(() => browserCookies("[]")).toThrow("cookiesIncomplete");
    expect(() => browserCookies("not json")).toThrow("cookiesIncomplete");
  });

  test("LinkedIn goes out with the browser's own identity, kept for the account it turns out to be", async () => {
    const root = mkdtempSync(join(tmpdir(), "browserIdentity-"));
    const browser = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142 Safari/537.36", secChUa: '"Chromium";v="142"', secChUaMobile: "?0", secChUaPlatform: '"Windows"', acceptLanguage: "en-US,en;q=0.9" };
    const seen: unknown[] = [];
    const { context, created } = world({ ok: true, loginState: "loggedIn", screenName: "samk" });
    const engine = context.directLinkedin as unknown as (account: unknown) => unknown;
    (context as unknown as Record<string, unknown>).directLinkedin = (account: unknown) => { seen.push(JSON.parse(readFileSync(join(root, "browserImport", "browser.json"), "utf8"))); return engine(account) };
    const answer = await signInConsoleAccount({ platform: "linkedin", method: "cookies", account: "browser", cookies, source: "browser", browser }, {}, { importContext: async () => context, importStateRoot: root });
    expect(answer).toMatchObject({ signedIn: true, detail: "samk is connected" });
    expect(seen).toEqual([browser]);
    expect(JSON.parse(readFileSync(join(root, "samk", "browser.json"), "utf8"))).toEqual(browser);
    expect(existsSync(join(root, "browserImport"))).toBe(false);
    expect(created).toHaveLength(1);
  });

  test("a phone's browser is turned away before LinkedIn sees anything", async () => {
    const root = mkdtempSync(join(tmpdir(), "browserIdentity-"));
    const { context, pinged, created } = world({ ok: true, loginState: "loggedIn", screenName: "samk" });
    const browser = { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/142 Mobile Safari/537.36", secChUaMobile: "?1" };
    const answer = await signInConsoleAccount({ platform: "linkedin", method: "cookies", account: "browser", cookies, source: "browser", browser }, {}, { importContext: async () => context, importStateRoot: root });
    expect(answer.signedIn).toBe(false);
    expect(pinged).toHaveLength(0);
    expect(created).toHaveLength(0);
    expect(existsSync(join(root, "browserImport"))).toBe(false);
  });

  test("an identity is only what a browser could send", () => {
    expect(browserIdentityOf({ userAgent: "Mozilla/5.0 (X11) Chrome/142", secChUa: "a\nb", extra: "x" })).toEqual({ userAgent: "Mozilla/5.0 (X11) Chrome/142" });
    expect(browserIdentityOf({ userAgent: "short" })).toBeNull();
    expect(browserIdentityOf("Mozilla/5.0")).toBeNull();
  });
});
