import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { YOUTUBE_PLATFORM } from "../../youtube/account/session/index.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "youtubeOne", accountName: "youtubeOne", platform: "YOUTUBE", cookies: { "SAPISID": "x".repeat(20), "__Secure-3PAPISID": "x".repeat(20), "SID": "x".repeat(20), "HSID": "x".repeat(20), "SSID": "x".repeat(20), "APISID": "x".repeat(20), "LOGIN_INFO": "x".repeat(20) }, proxy: null } as never);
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
    directYoutube: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "youtubeOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log youtube session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["youtube", "session", "check", "--account", "youtubeOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "youtubeOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["youtubeOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["youtube", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("the engine refuses a post without live before it sends anything (rule 8)", () => {
    const dir = mkdtempSync(join(tmpdir(), "youtubeEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ SAPISID: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "post", account: "youtubeOne", platform: "youtube", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [YOUTUBE_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error || !engine.stdout.trim()) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "notLive" });
  });
});

describe("log youtube post", () => {
  const video = () => {
    const dir = mkdtempSync(join(tmpdir(), "youtubePost"));
    const path = join(dir, "clip.mp4");
    writeFileSync(path, "not really a video");
    return path;
  };

  test("a dry run says what it would upload and calls nothing", async () => {
    const r = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--alteredContent"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("as private");
    expect(r.out).toContain("altered content Yes");
    expect(r.calls).toEqual([]);
  });

  test("--live needs --approvedBy (rule 8)", async () => {
    const r = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("what no recording holds is refused, never guessed", async () => {
    const tags = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--tags", "a,b"]);
    const kids = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--madeForKids", "yes"]);
    expect(tags.err).toContain("youtubeFieldNotRecorded");
    expect(kids.err).toContain("youtubeFieldNotRecorded");
    expect([...tags.calls, ...kids.calls]).toEqual([]);
  });

  test("a title YouTube would refuse is caught first", async () => {
    const long = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "x".repeat(101)]);
    const angle = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "a <b>"]);
    const visibility = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "ok", "--visibility", "friends"]);
    expect(long.err).toContain("youtubeMetadataInvalid");
    expect(angle.err).toContain("youtubeMetadataInvalid");
    expect(visibility.err).toContain("visibilityInvalid");
  });

  test("the browser publish only does the recorded choices: other options are refused before anything opens", async () => {
    const pub = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--alteredContent", "--visibility", "public", "--live", "--approvedBy", "owner"]);
    const short = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--alteredContent", "--short", "--live", "--approvedBy", "owner"]);
    const noAi = await run(["youtube", "post", "--account", "youtubeOne", "--video", video(), "--title", "First", "--live", "--approvedBy", "owner"]);
    expect(pub.err).toContain("youtubeFieldNotRecorded");
    expect(short.err).toContain("youtubeFieldNotRecorded");
    expect(noAi.err).toContain("youtubeFieldNotRecorded");
    expect([...pub.calls, ...short.calls, ...noAi.calls]).toEqual([]);
  });
});

describe("log youtube delete", () => {
  test("a dry run names the video and calls nothing", async () => {
    const r = await run(["youtube", "delete", "--account", "youtubeOne", "--id", "uJDG5bKkfqk"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("uJDG5bKkfqk");
    expect(r.calls).toEqual([]);
  });

  test("an id that isn't a YouTube video id is refused before anything runs", async () => {
    const r = await run(["youtube", "delete", "--account", "youtubeOne", "--id", "watch?v=abc", "--live", "--approvedBy", "owner"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("itemIdInvalid");
    expect(r.calls).toEqual([]);
  });

  test("--live needs --approvedBy (rule 8)", async () => {
    const r = await run(["youtube", "delete", "--account", "youtubeOne", "--id", "uJDG5bKkfqk", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("a session YouTube doesn't accept stops it before the browser opens", async () => {
    const r = await run(["youtube", "delete", "--account", "youtubeOne", "--id", "uJDG5bKkfqk", "--live", "--approvedBy", "owner"], { answer: { ok: false, code: "sessionExpired", loginState: "loggedOut" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("sessionExpired");
    expect(r.calls).toEqual(["youtubeOne:ping"]);
  });
});
