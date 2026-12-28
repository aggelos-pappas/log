import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { PlatformEngineRun } from "../../platformKit/session/index.ts";
import { INSTAGRAM_PLATFORM } from "../../instagram/account/session/index.ts";
import { storeRead } from "../../inbox/catchUp/index.ts";
import { gateDeps } from "../twitter/helpers/voice.ts";
import { runCli } from "../runner/index.ts";
import { inboxContext, replySteps, takePending } from "../../inbox/watch/index.ts";
import { instagramDmsDeps } from "./index.ts";
import type { Conversation } from "../../search/conversations/index.ts";
import { SPAWNS_PROCESS_MS } from "../../../scripts/tests/timeouts.ts";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "instagramOne", accountName: "instagramOne", platform: "INSTAGRAM", cookies: { "sessionid": "x".repeat(20), "ds_user_id": "x".repeat(20), "csrftoken": "x".repeat(20) }, proxy: null } as never);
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
    directInstagram: (account, spec) => {
      calls.push(`${account.accountName}:${spec.action}`);
      return engine ?? { answer: { ok: false, code: "notExpected" }, refreshed: null };
    },
  });
  const row = store.rows.socialAccounts!.find((r) => r.accountName === "instagramOne")!;
  return { code, out: out.join("\n"), err: err.join("\n"), calls, row };
}

describe("log instagram session check", () => {
  test("loggedIn: the engine's answer goes to the account store", async () => {
    const r = await run(["instagram", "session", "check", "--account", "instagramOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "instagramOne" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:ping"]);
    expect(r.row.sessionState).toBe("loggedIn");
  });

  test("an account of another platform is refused before the engine is called", async () => {
    const r = await run(["instagram", "session", "check", "--account", "galwayOne"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("accountPlatformMismatch");
    expect(r.calls).toEqual([]);
  });

  test("the engine refuses cookies with no sessionid before it calls Instagram", () => {
    const dir = mkdtempSync(join(tmpdir(), "instagramEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ session: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "ping", account: "instagramOne", platform: "instagram", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [INSTAGRAM_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "sessionDead", loginState: "loggedOut" });
  }, SPAWNS_PROCESS_MS);
});

describe("log instagram dms", () => {
  const thread = { id: "340282366841710301", title: "someone", group: false, with: ["someone"], lastActivity: "2026-11-03T18:00:00Z", unread: true, pending: false };

  test("without --with it lists the threads from the engine's inbox, sending nothing", async () => {
    const r = await run(["instagram", "dms", "--account", "instagramOne"], { answer: { ok: true, loginState: "loggedIn", screenName: "instagramOne", threads: [{ ...thread, last: { id: "m1", at: thread.lastActivity, from: "someone", fromMe: false, text: "hi", kind: "text" } }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:inbox"]);
    expect(r.out).toContain("1 thread(s)");
    expect(r.out).toContain("● @someone · hi");
  });

  test("with --with it reads that thread's messages, oldest first, and keeps it for search and the voice index", async () => {
    const saved: Conversation[] = [];
    let reindexed = 0;
    const was = { ...instagramDmsDeps };
    instagramDmsDeps.save = (c) => saved.push(...c);
    instagramDmsDeps.reindex = () => void reindexed++;
    const r = await run(["instagram", "dms", "--account", "instagramOne", "--with", "@someone"], { answer: { ok: true, loginState: "loggedIn", thread, messages: [{ id: "m1", at: "2026-11-03T18:00:00Z", from: "me", fromMe: true, text: "whats up", kind: "text" }, { id: "m2", at: "2026-11-03T18:01:00Z", from: "someone", fromMe: false, text: "(clip from @creator)", kind: "clip" }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:thread"]);
    expect(r.out).toContain("2 message(s) with @someone");
    expect(r.out).toContain("me: whats up");
    expect(r.out).toContain("@someone: (clip from @creator)");
    Object.assign(instagramDmsDeps, was);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ platform: "instagram", account: "instagramOne", conversationId: thread.id });
    expect(saved[0]!.messages.map((m) => m.text)).toEqual(["whats up", "(clip from @creator)"]);
    expect(reindexed).toBe(1);
  });

  test("a name that matches several threads lists them to pick from", async () => {
    const r = await run(["instagram", "dms", "--account", "instagramOne", "--with", "some"], { answer: { ok: false, code: "threadAmbiguous", detail: "some matches 2 threads: give one's id", candidates: [{ id: "1", title: "someone", with: ["someone"] }, { id: "2", title: "somebody", with: ["somebody"] }] }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.out).toContain("threadAmbiguous");
    expect(r.out).toContain("  2  somebody (@somebody)");
  });

  test("a limit out of range is refused before the engine is called", async () => {
    const r = await run(["instagram", "dms", "--account", "instagramOne", "--limit", "150"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("--limit must be 1 to 100");
    expect(r.calls).toEqual([]);
  });

  test("the engine refuses a thread read with no thread named, before it calls Instagram", () => {
    const dir = mkdtempSync(join(tmpdir(), "instagramEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ sessionid: "x".repeat(40) }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "thread", account: "instagramOne", platform: "instagram", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [INSTAGRAM_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "threadNeeded" });
  }, SPAWNS_PROCESS_MS);
});

describe("log instagram send", () => {
  test("without --live it is a dry run that calls nothing", async () => {
    const r = await run(["instagram", "send", "--account", "instagramOne", "--with", "someone", "--text", "yo\nwhats good", "--photo", "meme.jpg"]);
    expect(r.code).toBe(0);
    expect(r.calls).toEqual([]);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("1. (photo) meme.jpg");
    expect(r.out).toContain("3. whats good");
  });

  test("--live needs --approvedBy before anything is sent", async () => {
    const r = await run(["instagram", "send", "--account", "instagramOne", "--with", "someone", "--text", "yo", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("--live sends through the engine and reports each message's id", async () => {
    const r = await run(["instagram", "send", "--account", "instagramOne", "--with", "someone", "--text", "yo", "--photo", "meme.jpg", "--live", "--approvedBy", "the owner"], { answer: { ok: true, loginState: "loggedIn", sent: [{ id: "p1", kind: "photo" }, { id: "t1", kind: "text", text: "yo" }] }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:send"]);
    expect(r.out).toContain("sent 2 message(s)");
    expect(r.out).toContain("yo · t1");
  });
});

describe("who an Instagram message goes to", () => {
  test("a name, a handle and an id all gate against the same chat, and followUp reaches the gate", async () => {
    const at = "2026-12-27T10:00:00.000Z";
    storeRead("instagram", "instagramOne", "90011", "dm", { id: "m1", at, from: "robinmade", fromMe: false, text: "yo", chatName: "Robin" }, new Date(at), "backfill");
    const gate = gateDeps.gate;
    const gated: Record<string, unknown>[] = [];
    gateDeps.gate = async (_context, send) => {
      gated.push(send as Record<string, unknown>);
      return { ok: false, refused: "held (test)" };
    };
    try {
      for (const who of ["robinmade", "Robin", "90011"]) await run(["instagram", "send", "--account", "instagramOne", "--with", who, "--text", "yo man", "--followUp", "--live", "--approvedBy", "the owner"]);
      for (const send of gated) expect(send).toMatchObject({ to: "@robinmade", conversationId: "90011", followUp: true });
      expect(gated.length).toBe(3);
    } finally {
      gateDeps.gate = gate;
    }
  });
});

describe("log instagram watch", () => {
  test("new messages from others go to the inbox, the account's own don't", async () => {
    process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "inbox"));
    const lines: string[] = [];
    const code = await runCli(["instagram", "watch", "--account", "instagramOne", "--seconds", "5", "--inbox"], {
      accounts: fixture(),
      out: () => {},
      err: (l) => lines.push(l),
      directInstagramLive: async (_account, spec, onLive) => {
        expect(spec.action).toBe("watch");
        onLive({ type: "watching", host: "edge-mqtt.facebook.com" });
        onLive({ type: "message", thread: "111", title: "someone", from: "someone", fromMe: false, text: "yo", at: "2026-11-04T00:00:00Z" });
        onLive({ type: "message", thread: "111", title: "someone", from: "me", fromMe: true, text: "hey", at: "2026-11-04T00:00:01Z" });
        return { answer: { ok: true, loginState: "loggedIn", watchedSeconds: 5 }, refreshed: null };
      },
    });
    const pending = takePending();
    expect(code).toBe(0);
    expect(lines.join("\n")).toContain("@someone: yo");
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ platform: "instagram", account: "instagramOne", conversationId: "111", with: "someone", text: "yo" });
  });

  test("the inbox hook tells the agent to answer on Instagram through the MCP, never the browser", () => {
    const text = inboxContext([{ platform: "instagram", account: "instagramOne", conversationId: "111", with: "someone", text: "yo", at: "2026-11-04T00:00:00Z", box: "dm", seenAt: "2026-11-04T00:00:01Z" }])!;
    expect(text).toContain("NEW INSTAGRAM MESSAGE");
    expect(text).not.toContain("instagramSendLive");
    expect(replySteps("instagram", "instagramOne")).toContain("never through the browser");
    expect(replySteps("instagram", "instagramOne")).toContain("`instagramSendLive` { account: \"instagramOne\"");
  });

  test("the engine refuses a send with nothing in it, before it calls Instagram", () => {
    const dir = mkdtempSync(join(tmpdir(), "instagramEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ sessionid: "x".repeat(40) }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "send", with: "someone", live: true, approvedBy: "the owner", account: "instagramOne", platform: "instagram", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [INSTAGRAM_PLATFORM.engine, spec], { encoding: "utf8" });
    if (engine.error) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "nothingToSend" });
  }, SPAWNS_PROCESS_MS);
});

function reel(name = "reel.mp4"): string {
  const path = join(mkdtempSync(join(tmpdir(), "instagramPost")), name);
  writeFileSync(path, "not really a video");
  return path;
}

describe("log instagram post", () => {
  test("without --live it is a dry run, says there is no AI label, and the engine isn't called", async () => {
    const r = await run(["instagram", "post", "--account", "instagramOne", "--video", reel(), "--caption", "hello", "--tag", "@pal", "--tag", "friend,pal"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.out).toContain("tagging @pal, @friend");
    expect(r.out).toContain("no AI label");
    expect(r.calls).toEqual([]);
  });

  test("--live needs --approvedBy", async () => {
    const r = await run(["instagram", "post", "--account", "instagramOne", "--video", reel(), "--caption", "hello", "--live"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("notApproved");
    expect(r.calls).toEqual([]);
  });

  test("--aiLabel is refused, since nothing can set it, even on a dry run", async () => {
    const r = await run(["instagram", "post", "--account", "instagramOne", "--video", reel(), "--caption", "hello", "--aiLabel"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("aiLabelUnsupported");
    expect(r.calls).toEqual([]);
  });

  test("bad files, captions and tags are refused before anything is sent", async () => {
    const live = ["--live", "--approvedBy", "m"];
    const post = (...more: string[]) => run(["instagram", "post", "--account", "instagramOne", ...more, ...live]);
    expect((await post("--video", "nowhere.mp4", "--caption", "x")).err).toContain("videoMissing");
    expect((await post("--video", reel("notes.txt"), "--caption", "x")).err).toContain("videoTypeUnsupported");
    expect((await post("--video", reel(), "--caption", "x".repeat(2201))).err).toContain("captionTooLong");
    expect((await post("--video", reel(), "--caption", Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" "))).err).toContain("hashtagsTooMany");
    expect((await post("--video", reel(), "--caption", Array.from({ length: 21 }, (_, i) => `@p${i}`).join(" "))).err).toContain("tagsTooMany");
    expect((await post("--video", reel(), "--caption", "x", "--tag", Array.from({ length: 21 }, (_, i) => `p${i}`).join(","))).err).toContain("tagsTooMany");
    expect((await post("--video", reel(), "--caption", "x", "--tag", "not a handle")).err).toContain("tagInvalid");
    expect((await post("--video", reel(), "--caption", "x", "--cover", "nowhere.jpg")).err).toContain("coverMissing");
    expect((await post("--video", reel(), "--caption", "x", "--cover", reel("cover.png"))).err).toContain("coverTypeUnsupported");
  });

  test("live, the engine posts the Reel and its answer names the link", async () => {
    const seen: Record<string, unknown>[] = [];
    const out: string[] = [];
    const path = reel();
    const cover = reel("cover.jpg");
    const code = await runCli(["instagram", "post", "--account", "instagramOne", "--video", path, "--caption", "hello", "--cover", cover, "--tag", "pal", "--live", "--approvedBy", "mandeep"], {
      accounts: fixture(),
      out: (l) => out.push(l),
      err: () => {},
      directInstagram: (_a, spec) => (seen.push(spec), { answer: { ok: true, loginState: "loggedIn", mediaCode: "DAbc123xyz", mediaId: "35_42", url: "https://www.instagram.com/reel/DAbc123xyz/", tags: ["pal"] }, refreshed: null }),
    });
    expect(code).toBe(0);
    expect(seen).toEqual([{ action: "post", live: true, approvedBy: "mandeep", video: path, caption: "hello", cover, tags: ["pal"] }]);
    expect(out.join("\n")).toContain("https://www.instagram.com/reel/DAbc123xyz/");
  });

  test("Instagram's refusal stops the run, nothing retried", async () => {
    const r = await run(["instagram", "post", "--account", "instagramOne", "--video", reel(), "--caption", "x", "--live", "--approvedBy", "m"], { answer: { ok: false, code: "reelRefused", detail: "configure failed" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("reelRefused");
    expect(r.calls).toEqual(["instagramOne:post"]);
  });
});

describe("log instagram profile", () => {
  const before = { username: "instagramOne", name: "Old", bio: "old bio", link: "", suggested: true, business: false };

  test("show reads the profile from the engine and changes nothing", async () => {
    const r = await run(["instagram", "profile", "show", "--account", "instagramOne"], { answer: { ok: true, loginState: "loggedIn", profile: before }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:profileShow"]);
    expect(r.out).toContain('bio: "old bio"');
    expect(r.out).toContain("shown in suggestions: true");
  });

  test("edit is a dry run without --live and calls nothing", async () => {
    const r = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--bio", "new bio", "--name", "New"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.calls).toEqual([]);
  });

  test("--live needs --approvedBy, and values Instagram would refuse are caught first", async () => {
    const unapproved = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--bio", "x", "--live"]);
    const nothing = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--live", "--approvedBy", "owner"]);
    const username = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--username", "bad..name", "--live", "--approvedBy", "owner"]);
    const bio = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--bio", "x".repeat(151), "--live", "--approvedBy", "owner"]);
    const link = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--link", "not a url", "--live", "--approvedBy", "owner"]);
    expect(unapproved.err).toContain("notApproved");
    for (const r of [nothing, username, bio, link]) expect(r.err).toContain("profileInvalid");
    expect([...unapproved.calls, ...nothing.calls, ...username.calls, ...bio.calls, ...link.calls]).toEqual([]);
  });

  test("live, the engine's before and after are printed", async () => {
    const r = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--bio", "new bio", "--live", "--approvedBy", "owner"], { answer: { ok: true, loginState: "loggedIn", changed: ["bio"], before, after: { ...before, bio: "new bio" } }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:profile"]);
    expect(r.out).toContain('bio: "old bio"');
    expect(r.out).toContain('bio: "new bio"');
  });

  test("an answer that still shows the old value fails the run", async () => {
    const r = await run(["instagram", "profile", "edit", "--account", "instagramOne", "--bio", "new bio", "--live", "--approvedBy", "owner"], { answer: { ok: false, code: "profileNotChanged", detail: "Instagram's own answer still shows the old bio", loginState: "loggedIn", before, after: before }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.err).toContain("profileNotChanged");
  });
});

describe("log instagram comment", () => {
  test("a dry run names the post and calls nothing", async () => {
    const r = await run(["instagram", "comment", "--account", "instagramOne", "--post", "https://www.instagram.com/p/CUGKlJQhJtc/", "--text", "nice"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run");
    expect(r.calls).toEqual([]);
  });

  test("a bad post, an empty comment or a bad id is refused before anything is sent", async () => {
    const post = await run(["instagram", "comment", "--account", "instagramOne", "--post", "https://example.com/p/x/", "--text", "hi", "--live", "--approvedBy", "owner"]);
    const empty = await run(["instagram", "comment", "--account", "instagramOne", "--post", "CUGKlJQhJtc", "--text", " ", "--live", "--approvedBy", "owner"]);
    const id = await run(["instagram", "comment", "delete", "--account", "instagramOne", "--post", "CUGKlJQhJtc", "--id", "abc", "--live", "--approvedBy", "owner"]);
    for (const r of [post, empty, id]) expect(r.err).toContain("commentInvalid");
    expect([...post.calls, ...empty.calls, ...id.calls]).toEqual([]);
  });

  test("live, the comment's id from Instagram's answer is printed with how to delete it", async () => {
    const r = await run(["instagram", "comment", "--account", "instagramOne", "--post", "CUGKlJQhJtc", "--text", "nice", "--live", "--approvedBy", "owner"], { answer: { ok: true, loginState: "loggedIn", event: "commented", mediaPk: "266", commentPk: "181", text: "nice" }, refreshed: null });
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["instagramOne:comment"]);
    expect(r.out).toContain("comment 181");
    expect(r.out).toContain("comment delete");
  });

  test("delete goes to the engine as uncomment and a refusal stops it", async () => {
    const r = await run(["instagram", "comment", "delete", "--account", "instagramOne", "--post", "CUGKlJQhJtc", "--id", "181", "--live", "--approvedBy", "owner"], { answer: { ok: false, code: "commentRefused", detail: "no", loginState: "loggedIn" }, refreshed: null });
    expect(r.code).toBe(1);
    expect(r.calls).toEqual(["instagramOne:uncomment"]);
    expect(r.err).toContain("commentRefused");
  });

  test("the engine refuses a comment without live before it sends anything (rule 8)", () => {
    const dir = mkdtempSync(join(tmpdir(), "instagramEngine"));
    const cookiesPath = join(dir, "cookies.json");
    writeFileSync(cookiesPath, JSON.stringify({ sessionid: "x" }));
    const spec = join(dir, "spec.json");
    writeFileSync(spec, JSON.stringify({ action: "comment", post: "CUGKlJQhJtc", text: "hi", account: "instagramOne", platform: "instagram", route: { proxy: null }, stateRoot: join(dir, "state"), cookiesPath }));
    const engine = spawnSync(process.env.LOG_PYTHON || "python", [INSTAGRAM_PLATFORM.engine, spec], { encoding: "utf8", env: { ...process.env, LOG_INSTAGRAM_HOST: "inline" } });
    if (engine.error || !engine.stdout.trim()) throw new Error("Python did not run: set LOG_PYTHON");
    expect(JSON.parse(engine.stdout.trim().split("\n").pop()!)).toMatchObject({ ok: false, code: "notLive" });
  }, SPAWNS_PROCESS_MS);
});
