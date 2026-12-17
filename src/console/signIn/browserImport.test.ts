import { describe, expect, test } from "bun:test";
import type { CommandContext } from "../../cli/runner/types.ts";
import { signInConsoleAccount } from "./client.ts";
import { browserCookies } from "./helpers/browserImport.ts";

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
});
