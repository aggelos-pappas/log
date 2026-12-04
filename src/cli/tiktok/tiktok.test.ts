import { tiktokSearchCommand } from "./search";
import { describe, expect, test, spyOn } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { runCli } from "../runner/index.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "tiktokOne", accountName: "tiktokOne", platform: "TIKTOK", cookies: { "sessionid": "x".repeat(20), "sid_tt": "x".repeat(20) }, proxy: null } as never);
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
    directTiktok: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "tiktokOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

test("refused query scrape checkpoints links for resume and leaves Camoufox open", async () => {
  const folder = mkdtempSync(join(tmpdir(), "tiktokHandoff"));
  const output = join(folder, "videos.json");
  const url = "https://www.tiktok.com/@creator/video/7676887069293153566";
  const previous = process.env.LOG_INSPECT_CURRENT;
  process.env.LOG_INSPECT_CURRENT = join(folder, "current.json");
  const { writeCurrentInspect } = await import("../../browser/inspect/index.ts");
  const search = spyOn(tiktokSearchCommand, "run").mockImplementation(async () => ({ code: 1, stdout: JSON.stringify({ stopped: "browserError", videos: [{url}] }) }));
  const events: string[] = [];
  try {
    writeCurrentInspect({ account: "tiktokOne", runDir: folder, commandsPath: "c", repliesPath: "r", startedAt: new Date().toISOString() });
    const accounts = fixture();
    Object.assign(accounts.rows.socialAccounts!.find(r => r.accountName === "tiktokOne")!, { browserDriver: "camoufox" });
    const args = ["tiktok", "scrape", "--query", "campus", "--account", "tiktokOne", "--output", output];
    const context: Parameters<typeof runCli>[1] = {
      accounts, err: () => {}, out: () => {},
      sendInspect: async (_session, action) => {
        events.push(action);
        return { ok: true, stopped: true };
      },
      directTiktok: (_account, spec) => {
        events.push("extract");
        return { answer: { ok: true, data: { id: spec.videoId } }, refreshed: null };
      },
    };
    expect(await runCli([...args, "--live"], context)).toBe(1);
    expect(JSON.parse(readFileSync(output, "utf8"))).toMatchObject({ account: "tiktokOne", mode: "detail", stopped: "discoveryRefused", pending: [url] });
    expect(events).toEqual([]);
    expect(await runCli([...args, "--resume"], context)).toBe(0);
    expect(events).toEqual(["extract"]);
  } finally {
    search.mockRestore();
    if (previous === undefined) delete process.env.LOG_INSPECT_CURRENT;
    else process.env.LOG_INSPECT_CURRENT = previous;
  }
});

for (const mode of ["broad", "profiles", "competitor"]) {
  test(`${mode} discovery applies its batch pacing`, async () => {
    const videos = Array.from({ length: 61 }, (_, i) => ({ url: `https://www.tiktok.com/@creator/video/76768870692931535${String(i).padStart(2, "0")}` }));
    const search = spyOn(tiktokSearchCommand, "run").mockImplementation(async () => ({ code: 0, stdout: JSON.stringify({ videos }) }));
    const pauses: number[][] = [];
    let attempts = 0;
    try {
      const code = await runCli(["tiktok", "scrape", "--account", "tiktokOne", "--mode", mode, "--query", "campus", "--live", "--limit", mode === "profiles" ? "20" : "61"], {
        accounts: fixture(), err: () => {}, out: () => {},
        sleep: async ms => { pauses.push([attempts, ms]); },
        directTiktok: (_account, spec) => {
          attempts++;
          return { answer: { ok: true, data: { id: spec.videoId } }, refreshed: null };
        },
      });
      expect(code).toBe(0);
      expect(attempts).toBe(mode === "profiles" ? 20 : 61);
      expect(pauses).toEqual(mode === "broad" ? [[30, 30_000], [60, 30_000]] : []);
    } finally { search.mockRestore(); }
  });
}

describe("TikTok discovery limits", () => {
  for (const mode of ["broad", "profiles", "competitor"]) {
    test(`${mode} forwards mode defaults to discovery`, async () => {
      const search = spyOn(tiktokSearchCommand, "run").mockImplementation(async () => ({ code: 0, stdout: '{"videos":[]}' }));
      try {
        const result = await run(["tiktok", "scrape", "--account", "tiktokOne", "--query", "campus", "--live", "--mode", mode]);
        expect(result.code).toBe(0);
        expect(search.mock.calls[0][1]).toEqual(["--account", "tiktokOne", "--query", "campus", "--live", "--json", "--limit", "100", "--pages", mode === "profiles" ? "1" : "10"]);
      } finally { search.mockRestore(); }
    });
  }
});

test("resume replaces a failed seed and processes pending links without searching", async () => {
  const output = join(mkdtempSync(join(tmpdir(), "discoveryResume")), "profiles.json");
  const ids = ["7676887069293153566", "7676887069293153567", "7676887069293153568"];
  const links = ids.map(id => `https://www.tiktok.com/@creator/video/${id}`);
  writeFileSync(output, JSON.stringify({ schemaVersion: "1.0", account: "tiktokOne", mode: "profiles", query: "campus", requestedUrl: null, discoveredCount: 3, extractedCount: 1, requestsUsed: 3, videos: [{ id: ids[0], author: { sec_uid: "known" }, recentVideos: [] }, { id: ids[1] }], failures: [{ link: links[1], status: null }], pending: [links[2]], search: { complete: true } }));
  const seen: unknown[] = [];
  const waits: number[] = [];
  const resume = () => runCli(["tiktok", "scrape", "--account", "tiktokOne", "--mode", "profiles", "--query", "campus", "--resume", "--output", output], {
    accounts: fixture(), sleep: async ms => { waits.push(ms); }, out: () => {}, err: () => {}, directTiktok: (_account, spec) => {
      seen.push(spec.videoId);
      if (seen.length === 1) return { refreshed: null, answer: { ok: false, code: "governorBlocked", detail: "cooldown active for 537s" } };
      expect(spec.knownCreators).toContain("known");
      return { refreshed: null, answer: { ok: true, data: { id: spec.videoId }, requestsUsed: 1 } };
    },
  });
  expect(await resume()).toBe(1);
  expect(seen).toEqual([ids[1]]);
  expect(JSON.parse(readFileSync(output, "utf8")).pending).toContain(links[1]);
  expect(await resume()).toBe(0);
  expect(seen).toEqual([ids[1], ids[1], ids[2]]);
  expect(waits).toEqual([]);
  const result = JSON.parse(readFileSync(output, "utf8"));
  expect(result.videos.map((v: {id: string}) => v.id)).toEqual(ids);
  expect(result).toMatchObject({ extractedCount: 3, requestsUsed: 5, extractionComplete: true, pending: [], failures: [] });
});

test("resume refuses excess or unrelated video IDs before extraction", async () => {
  const output = join(mkdtempSync(join(tmpdir(), "discoveryScope")), "videos.json");
  const url = "https://www.tiktok.com/@creator/video/7676887069293153566";
  const other = "https://www.tiktok.com/@creator/video/7676887069293153567";
  for (const [input, query, requestedUrl, pending] of [
    ["--query", "campus", null, [url, other]],
    ["--url", null, url, [other]],
  ] as const) {
    writeFileSync(output, JSON.stringify({ schemaVersion: "1.0", account: "tiktokOne", mode: "detail", query, requestedUrl, discoveredCount: 1, videos: [], failures: [], pending }));
    const result = await run(["tiktok", "scrape", "--account", "tiktokOne", input, query ?? url, "--resume", "--output", output]);
    expect(result.code).toBe(2);
    expect(result.err).toContain("original discovery scope");
    expect(result.calls).toEqual([]);
  }
});

test("scrape refuses an output already locked by another run", async () => {
  const output = join(mkdtempSync(join(tmpdir(), "discoveryLock")), "videos.json");
  mkdirSync(output + ".lock");
  const result = await run(["tiktok", "scrape", "--account", "tiktokOne", "--url", "https://www.tiktok.com/@creator/video/7676887069293153566", "--output", output]);
  expect(result.code).toBe(2);
  expect(result.err).toContain("Another scrape owns this output lock");
  expect(result.calls).toEqual([]);
});

describe("log tiktok session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["tiktok", "session", "check", "--account", "tiktokOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "tiktokOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["tiktokOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["tiktok", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });
});

describe("log tiktok stats", () => {
  const answer = {
    ok: true,
    loginState: "loggedIn" as const,
    followers: 7,
    following: 41,
    totals: { views: 1332, likes: 91, comments: 0, shares: 1, saves: 5 },
    posts: [
      { id: "7708913986665712917", caption: "logLaunchVideo", postedAt: 1794872580, seconds: 31.5, views: 1158, likes: 90, comments: 0, shares: 1, saves: 5, inReview: false, pinned: false },
      { id: "7702591005236808978", caption: "We have built something really cool here", postedAt: 1793485620, seconds: 20, views: 174, likes: 1, comments: 0, shares: 0, saves: 0, inReview: false, pinned: false },
    ],
  };

  test("reads followers and each post's numbers through the engine's stats action", async () => {
    const r = await run(["tiktok", "stats", "--account", "tiktokOne", "--limit", "2"], { answer, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["tiktokOne:stats"]);
    expect(r.out).toContain("7 followers · 41 following · 2 posts read: 1332 views · 91 likes");
    expect(r.out).toContain("1158 views · 90 likes · 0 comments · 1 shares · 5 saves");
    expect(r.out).toContain("https://www.tiktok.com/@tiktokOne/video/7708913986665712917");
  });

  test("--json gives the posts as data", async () => {
    const r = await run(["tiktok", "stats", "--account", "tiktokOne", "--json"], { answer, refreshed: null });
    const data = JSON.parse(r.out);
    expect(data.followers).toBe(7);
    expect(data.posts[0].views).toBe(1158);
  });

  test("TikTok's refusal is said with its code and nothing is retried", async () => {
    const r = await run(["tiktok", "stats", "--account", "tiktokOne"], { answer: { ok: false, code: "signatureRequired", detail: "TikTok answered HTTP 200 with an empty body" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("signatureRequired");
    expect(r.err).toContain("Nothing is retried");
    expect(r.calls).toEqual(["tiktokOne:stats"]);
  });

  test("an out-of-range --limit is refused before the engine is called", async () => {
    const r = await run(["tiktok", "stats", "--account", "tiktokOne", "--limit", "9999"]);
    expect(r.code).toBe(1);
    expect(r.calls).toEqual([]);
  });

  test("--limit reaches the engine", async () => {
    const seen: unknown[] = [];
    const store = fixture();
    await runCli(["tiktok", "stats", "--account", "tiktokOne", "--limit", "2"], { accounts: store, out: () => {}, err: () => {}, directTiktok: (_a, spec) => (seen.push(spec), { answer, refreshed: null }) });
    expect(seen).toEqual([{ action: "stats", limit: 2 }]);
  });
});

describe("log tiktok scrape", () => {
  const id = "7676887069293153566";
  const args = ["tiktok", "scrape", "--account", "tiktokOne", "--url", `https://www.tiktok.com/@creator/video/${id}`, "--json"];

  test("exports comments and replies inside the video", async () => {
    const data = { id, comments: [{ id: "100", text: "Question", replies: [{ id: "101", text: "Answer" }] }] };
    const r = await run(args, { answer: { ok: true, data }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["tiktokOne:details"]);
    expect(JSON.parse(r.out)).toMatchObject({ videos: [data], extractedCount: 1, extractionComplete: true });
  });

  test("retains the video and partial comments after a comment request is throttled", async () => {
    const data = { id, comments: [{ id: "100", text: "Question", replies: [] }] };
    const r = await run(args, { answer: { ok: false, code: "tiktokBlocked", status: 429, data }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.calls).toEqual(["tiktokOne:details"]);
    expect(JSON.parse(r.out)).toMatchObject({
      videos: [data], extractedCount: 0, extractionComplete: false, failures: [{ status: 429 }],
    });
  });
});

function clip(): string {
  const dir = mkdtempSync(join(tmpdir(), "tiktokPost"));
  const path = join(dir, "clip.mp4");
  writeFileSync(path, "not really a video");
  return path;
}

describe("log tiktok post", () => {
  test("without --live it is a dry run and the engine isn't called", async () => {
    const r = await run(["tiktok", "post", "--account", "tiktokOne", "--video", clip(), "--caption", "hello"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.calls).toEqual([]);
  });

  test("--live needs --approvedBy", async () => {
    const r = await run(["tiktok", "post", "--account", "tiktokOne", "--video", clip(), "--caption", "hello", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("a missing file, a non-video or a bad visibility is refused before anything is sent", async () => {
    expect((await run(["tiktok", "post", "--account", "tiktokOne", "--video", "nowhere.mp4", "--caption", "x", "--live", "--approvedBy", "m"])).err).toContain("videoMissing");
    const text = join(mkdtempSync(join(tmpdir(), "tiktokPost")), "notes.txt");
    writeFileSync(text, "x");
    expect((await run(["tiktok", "post", "--account", "tiktokOne", "--video", text, "--caption", "x", "--live", "--approvedBy", "m"])).err).toContain("videoTypeUnsupported");
    expect((await run(["tiktok", "post", "--account", "tiktokOne", "--video", clip(), "--caption", "x", "--visibility", "public", "--live", "--approvedBy", "m"])).err).toContain("visibilityInvalid");
  });

  test("live, the engine posts and its answer names the new post", async () => {
    const seen: Record<string, unknown>[] = [];
    const store = fixture();
    const out: string[] = [];
    const path = clip();
    const code = await runCli(["tiktok", "post", "--account", "tiktokOne", "--video", path, "--caption", "hello", "--visibility", "onlyMe", "--live", "--approvedBy", "mandeep"], {
      accounts: store,
      out: (l) => out.push(l),
      err: () => {},
      directTiktok: (_a, spec) => (seen.push(spec), { answer: { ok: true, itemId: "7709617645145902356", videoId: "v1c025", url: "https://www.tiktok.com/@tiktokOne/video/7709617645145902356" }, refreshed: null }),
    });
    expect(code).toBe(0);
    expect(seen).toEqual([{ action: "post", live: true, approvedBy: "mandeep", video: path, caption: "hello", visibility: "onlyMe" }]);
    expect(out.join("\n")).toContain("https://www.tiktok.com/@tiktokOne/video/7709617645145902356");
  });

  test("TikTok's refusal stops the run, nothing retried", async () => {
    const r = await run(["tiktok", "post", "--account", "tiktokOne", "--video", clip(), "--caption", "x", "--live", "--approvedBy", "m"], { answer: { ok: false, code: "tiktokRefused", detail: "status 5" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("tiktokRefused");
    expect(r.calls).toEqual(["tiktokOne:post"]);
  });
});

describe("log tiktok delete", () => {
  test("a dry run unless --live, and an id must be a post id", async () => {
    const dry = await run(["tiktok", "delete", "--account", "tiktokOne", "--id", "7709617645145902356"]);
    expect(dry.code).toBe(0);
    expect(dry.calls).toEqual([]);
    const bad = await run(["tiktok", "delete", "--account", "tiktokOne", "--id", "abc", "--live", "--approvedBy", "m"]);
    expect(bad.err).toContain("itemIdInvalid");
    expect(bad.calls).toEqual([]);
  });

  test("live, the engine deletes by the post's id", async () => {
    const r = await run(["tiktok", "delete", "--account", "tiktokOne", "--id", "7709617645145902356", "--live", "--approvedBy", "m"], { answer: { ok: true, itemId: "7709617645145902356", deleted: true }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["tiktokOne:deletePost"]);
    expect(r.out).toContain("deleted post 7709617645145902356");
  });
});
