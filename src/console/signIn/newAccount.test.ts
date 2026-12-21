import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readLocalAccounts } from "../../accounts/store/index.ts";
import type { CommandContext } from "../../cli/runner/types.ts";
import type { SessionReport } from "../../platformKit/sessionCheck/index.ts";
import type { SignInAccount, SignInActors, SignInStore } from "../../platformKit/signIn/index.ts";
import { signInConsoleAccount } from "./client.ts";

function report(account: SignInAccount, verdict: SessionReport["verdict"]): SessionReport {
  return { id: account.id, platform: account.platform, account: account.name, verdict, code: verdict === "signedIn" ? null : "sessionDead", detail: null, httpStatus: null, checkedAt: "2026-12-21T10:00:00.000Z", next: null };
}

function memoryStore(): SignInStore {
  const rows = new Map<string, { snapshot: unknown; route: "browser" | "cookies"; savedAt: number }>();
  return {
    load: (id) => rows.get(id) ?? null,
    keep: (id, snapshot, route, now) => rows.set(id, { snapshot: JSON.parse(JSON.stringify(snapshot)), route, savedAt: now }),
    drop: (id) => rows.delete(id),
  };
}

describe("browser sign-in for an account the workspace doesn't have yet", () => {
  test("adds the account and opens its browser instead of refusing it", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "newAccount-")), "localAccounts.json");
    const env = { LOG_ACCOUNTS: "local", LOG_LOCAL_ACCOUNTS: path };
    const opened: string[] = [];
    const actors = (): SignInActors => ({
      check: async (account) => report(account, "signInNeeded"),
      open: async (account) => {
        opened.push(`${account.platform} ${account.name}`);
      },
      waitForOwner: async () => ({ finished: false }),
      save: async () => ({ saved: false, code: "notSaved", detail: null, at: "2026-12-21T10:00:00.000Z" }),
      recheck: async (account) => report(account, "signInNeeded"),
    });
    const answer = await signInConsoleAccount({ platform: "instagram", method: "browser", account: "freshGram" }, env, { actors, store: memoryStore(), callTool: async () => ({}) as never });
    expect(readLocalAccounts(path).map((row) => [row.platform, row.accountName])).toEqual([["INSTAGRAM", "freshGram"]]);
    expect(opened).toEqual(["instagram freshGram"]);
    expect(answer.next).toBe("browserCheck");
  });
});

function importWorld(answer: Record<string, unknown>) {
  const created: Record<string, unknown>[] = [];
  const ping = () => ({ answer });
  const context = {
    directInstagram: ping,
    directReddit: ping,
    directYoutube: ping,
    accounts: { list: async () => [], create: async (_: string, data: Record<string, unknown>) => { created.push(data); return data }, update: async () => ({}) },
  } as unknown as CommandContext;
  return { context, created };
}

describe("pasted cookies on a platform without its own cookie prompt", () => {
  test("Instagram cookies pasted in the console are checked and saved like the extension's", async () => {
    const { context, created } = importWorld({ ok: true, loginState: "loggedIn", screenName: "gram.user" });
    const answer = await signInConsoleAccount({ platform: "instagram", method: "cookies", account: "anything", cookies: "sessionid=s1; csrftoken=c1" }, {}, { importContext: async () => context });
    expect(answer).toMatchObject({ signedIn: true, detail: "gram.user is connected" });
    expect(created[0]).toMatchObject({ accountName: "gram.user", platform: "INSTAGRAM", cookies: { sessionid: "s1", csrftoken: "c1" } });
  });

  test("an answer that only echoes the probe's name is refused instead of saved as browserImport", async () => {
    const { context, created } = importWorld({ ok: true, loginState: "loggedIn", screenName: "browserImport" });
    const answer = await signInConsoleAccount({ platform: "reddit", method: "cookies", account: "anything", cookies: "reddit_session=r1" }, {}, { importContext: async () => context });
    expect(answer.signedIn).toBe(false);
    expect(created).toHaveLength(0);
  });

  test("a YouTube channel title with spaces still names the account", async () => {
    const { context, created } = importWorld({ ok: true, loginState: "loggedIn", screenName: "Mandeep Singh" });
    await signInConsoleAccount({ platform: "youtube", method: "cookies", account: "anything", cookies: "SID=a; HSID=b" }, {}, { importContext: async () => context });
    expect(created[0]).toMatchObject({ accountName: "MandeepSingh", platform: "YOUTUBE" });
  });
});

describe("a Facebook password for an account the workspace doesn't have yet", () => {
  test("adds the account and keeps its login instead of refusing it", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "newFacebook-")), "localAccounts.json");
    const answer = await signInConsoleAccount({ platform: "facebook", method: "password", account: "newFace", username: "face@example.com", password: "pw" }, { LOG_ACCOUNTS: "local", LOG_LOCAL_ACCOUNTS: path });
    expect(answer).toMatchObject({ next: "browserCheck", detail: "loginSaved" });
    expect(readLocalAccounts(path).map((row) => [row.platform, row.accountName, row.email])).toEqual([["FACEBOOK", "newFace", "face@example.com"]]);
  });
});
