import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { TwitterEngineRun, TwitterEngineSpec, TwitterSessionAnswer } from "../../twitter/account/session/index.ts";
import { fingerprint, loadQueue, saveQueue } from "../../twitter/queue/plan/index.ts";
import { queueLogLines } from "../../twitter/queue/store/index.ts";
import type { Queue } from "../../twitter/queue/plan/index.ts";
import { runCli } from "../runner/index.ts";
import { twitterSendDeps } from "./helpers/send.ts";
import { gateDeps, roomKindOf } from "./helpers/voice.ts";
import { ownActivityDeps } from "./helpers/queue.ts";
import { twitterDmsDeps } from "./helpers/dms.ts";
import { loadConversations } from "../../search/conversations/index.ts";
import { appendEvent, markGap, openGap } from "../../inbox/store/index.ts";
import { chatContextOf } from "../../inbox/context/index.ts";

const before = { LOG_DB: process.env.LOG_DB, LOG_TWITTER_STATE: process.env.LOG_TWITTER_STATE };
const own = mkdtempSync(join(tmpdir(), "twitterFamilies"));

beforeAll(() => {
  process.env.LOG_DB = join(own, "log.db");
  process.env.LOG_TWITTER_STATE = join(own, "twitter");
});

afterAll(() => {
  for (const [key, value] of Object.entries(before)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

beforeEach(() => {
  ownActivityDeps.refresh = async () => ({ ok: true, fresh: true, added: 0 });
  ownActivityDeps.changes = () => [];
});

const POST_A = "https://x.com/alice/status/1900000000000000001";
const POST_B = "https://x.com/bob/status/1900000000000000002";
const POST_C = "https://x.com/carol/status/1900000000000000003";

function fixture() {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "xTwo", accountName: "xTwo", platform: "TWITTER", cookies: { auth_token: "a".repeat(40), ct0: "b".repeat(40) }, proxy: null });
  return store;
}

type Script = (spec: TwitterEngineSpec) => TwitterSessionAnswer;

function harness(script: Script = () => ({ ok: false, code: "notExpected" }), start = Date.parse("2026-10-26T01:00:00Z")) {
  const store = fixture();
  const calls: TwitterEngineSpec[] = [];
  let clock = start;
  const out: string[] = [];
  const err: string[] = [];
  const run = async (argv: string[]) => {
    out.length = 0;
    err.length = 0;
    const code = await runCli(argv, {
      accounts: store,
      out: (l) => out.push(l),
      err: (l) => err.push(l),
      now: () => new Date(clock),
      sleep: async (ms) => {
        clock += ms;
      },
      directTwitter: (_account, spec): TwitterEngineRun => {
        calls.push(spec);
        return { answer: { loginState: "loggedIn", ...script(spec) }, refreshed: null };
      },
    });
    return { code, out: out.join("\n"), err: err.join("\n") };
  };
  return { run, calls, accounts: store, clockAt: () => clock };
}

describe("log twitter session webClient", () => {
  test("saves X's signed-in client through the account's one session and says where, sending nothing", async () => {
    const h = harness(() => ({ ok: true, folder: "C:/x/webClient/20261102T020000Z", scripts: ["https://abs.twimg.com/responsive-web/client-web/main.abc.js"], saved: [{ url: "https://abs.twimg.com/responsive-web/client-web/main.abc.js", file: "main.abc.js", bytes: 4096 }] }));
    const r = await h.run(["twitter", "session", "webClient", "--account", "xTwo"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("1 of 1 scripts saved");
    expect(h.calls).toEqual([{ action: "webClient" }]);
  });
});

describe("log twitter follows", () => {
  test("reads each handle once on the direct-API engine and sends nothing", async () => {
    const h = harness(() => ({ ok: true, screenName: "xtwo", checked: [{ handle: "alice", followsYou: true, youFollow: false }, { handle: "bob", followsYou: false, youFollow: true }] }));
    const r = await h.run(["twitter", "follows", "--account", "xTwo", "--handles", "@alice, bob,alice"]);
    expect(r.code).toBe(0);
    expect(h.calls).toEqual([{ action: "follows", handles: ["alice", "bob"] }]);
    expect(r.out).toContain("@alice: follows you, you don't follow them");
    expect(r.out).toContain("@bob: doesn't follow you, you follow them");
  });
});

describe("log twitter followers", () => {
  test("reads the account's own followers once on the direct-API engine and sends nothing", async () => {
    const h = harness(() => ({ ok: true, complete: true, followers: [{ userId: "1", handle: "alice", name: "Alice", bio: "builds agents", location: "Lisbon", followers: 120, following: 80, posts: 900, canDm: true, protected: false }] }));
    const r = await h.run(["twitter", "followers", "--account", "xTwo", "--limit", "50"]);
    expect(r.code).toBe(0);
    expect(h.calls).toEqual([{ action: "followers", limit: 50 }]);
    expect(r.out).toContain("1 followers read (all of them)");
    expect(r.out).toContain("@alice · 120 followers · Lisbon");
    expect((await h.run(["twitter", "followers", "--account", "xTwo", "--limit", "0"])).err).toContain("limitInvalid");
    expect(h.calls).toHaveLength(1);
  });

  const fake = (id: number) => ({ userId: String(id), handle: `fake${id}`, name: `Fake ${id}`, bio: "makes things", website: `https://fake${id}.example`, bioLinks: ["https://more.example"], location: "", followers: id, following: 1, posts: 1, canDm: true, protected: false });

  test("a read X refuses part-way keeps what it read, and --resume carries on after it", async () => {
    const h = harness((spec) => (!spec.cursor ? { ok: true, complete: false, pages: 5, nextCursor: "c1", followers: [fake(1), fake(2)] } : spec.cursor === "c1" ? { ok: false, code: "rateLimited", detail: "X answered 429", pages: 1, nextCursor: "c2", complete: false, followers: [fake(3)] } : { ok: true, complete: true, pages: 1, nextCursor: null, followers: [fake(4)] }));
    const first = await h.run(["twitter", "followers", "--account", "xTwo", "--limit", "900"]);
    expect(first.code).toBe(1);
    expect(first.out).toContain("3 were read and kept");
    expect(h.calls).toEqual([{ action: "followers", limit: 500 }, { action: "followers", limit: 500, cursor: "c1" }]);
    const kept = new Database(process.env.LOG_DB!, { readonly: true }).prepare("SELECT followerCount, extra FROM identityProfiles WHERE platform = 'twitter' AND userId = '3'").get() as { followerCount: number; extra: string };
    expect(kept.followerCount).toBe(3);
    expect(JSON.parse(kept.extra)).toMatchObject({ website: "https://fake3.example", bioLinks: "https://more.example", canDm: true });
    const second = await h.run(["twitter", "followers", "--account", "xTwo", "--resume", "--json"]);
    expect(h.calls[2]).toEqual({ action: "followers", limit: 200, cursor: "c2" });
    expect(second.err).toContain("after the 3 already read");
    expect(JSON.parse(second.out).followers).toHaveLength(1);
  });

  test("a follower X gave no profile for is never shown with 0 followers", async () => {
    const h = harness(() => ({ ok: true, complete: true, followers: [{ ...fake(9), bio: "", website: null, bioLinks: [], followers: null, following: null, posts: null, canDm: null, protected: null, profileMissing: true }] }));
    const r = await h.run(["twitter", "followers", "--account", "xTwo"]);
    expect(r.out).toContain("@fake9 · X gave no profile");
    expect(r.err).toContain("no bio, links or counts for 1 of 1");
  });
});

describe("log twitter dms", () => {
  const thread = (id: string, handle: string, lastFromMe: boolean, text: string) => ({ conversationId: id, box: "inbox" as const, type: "oneToOne" as const, with: [{ userId: id, handle }], lastAt: "2026-10-25T10:00:00Z", lastFromMe, lastText: text, unread: !lastFromMe, messagesLoaded: 1 });

  test("reads the inbox once on the direct-API engine and --waiting keeps who is waiting on a reply", async () => {
    const h = harness(() => ({ ok: true, screenName: "xtwo", waitingOnYou: 1, threads: [thread("1-2", "alice", false, "are you free"), thread("3-2", "bob", true, "talk soon")] }));
    const all = await h.run(["twitter", "dms", "--account", "xTwo"]);
    expect(all.code).toBe(0);
    expect(h.calls).toEqual([{ action: "inbox", limit: 20, export: true }]);
    expect(all.out).toContain("@alice · 2026-10-25T10:00:00Z · unread, waiting on you");
    expect(all.out).toContain("@bob");
    const waiting = await h.run(["twitter", "dms", "--account", "xTwo", "--waiting", "--limit", "5"]);
    expect(waiting.out).toContain("1 conversation waiting on a reply");
    expect(waiting.out).not.toContain("@bob");
    expect(h.calls[1]).toEqual({ action: "inbox", limit: 5, export: true });
  });

  test("a synced read says what it fetched, keeps the conversations for search, and reindexes only when something is new", async () => {
    let reindexed = 0;
    twitterDmsDeps.reindex = () => {
      reindexed++;
    };
    const conversations = [{ conversationId: "1:2", box: "xchat" as const, with: [{ userId: "1", handle: "alice" }], messages: [{ id: "9", conversationId: "1:2", time: "2026-10-25T10:00:00Z", senderId: "1", text: "are you free", fromMe: false, from: "alice" }] }];
    let fresh = 1;
    const h = harness(() => ({ ok: true, screenName: "xtwo", waitingOnYou: 1, threads: [thread("1:2", "alice", false, "are you free")], conversations, sync: { mode: "delta" as const, newEvents: fresh, newMessages: fresh, xchatPages: 1, legacyPages: 1, since: "8", seconds: 0.9, maxSequenceId: "9" } }));
    const r = await h.run(["twitter", "dms", "--account", "xTwo", "--json"]);
    expect(r.err).toContain("synced in 0.9 s: 1 new X Chat event since sequence 8");
    expect(JSON.parse(r.out).conversations).toBeUndefined();
    expect(loadConversations().find((c) => c.conversationId === "1:2")?.messages[0].text).toBe("are you free");
    expect(reindexed).toBe(1);
    fresh = 0;
    const quiet = await h.run(["twitter", "dms", "--account", "xTwo", "--full"]);
    expect(quiet.err).toContain("nothing to decrypt");
    expect(reindexed).toBe(1);
    expect(h.calls[1]).toEqual({ action: "inbox", limit: 20, export: true, full: true });
  });

  test("--conversation reads one thread, and bad input is refused before X is called", async () => {
    const h = harness(() => ({ ok: true, conversationId: "1-2", messages: [{ id: "9", conversationId: "1-2", time: "2026-10-25T10:00:00Z", senderId: "1", text: "hey", fromMe: false, from: "alice" }] }));
    const r = await h.run(["twitter", "dms", "--account", "xTwo", "--conversation", "1-2"]);
    expect(r.out).toContain("@alice: hey");
    expect(h.calls).toEqual([{ action: "inbox", limit: 20, conversationId: "1-2" }]);
    expect((await h.run(["twitter", "dms", "--account", "xTwo", "--limit", "0"])).err).toContain("limitInvalid");
    expect((await h.run(["twitter", "dms", "--account", "xTwo", "--conversation", "alice"])).err).toContain("conversationInvalid");
    expect(h.calls).toHaveLength(1);
  });

  test("--with <handle> reads only that person's legacy and X Chat threads, never the whole inbox, and merges them by time", async () => {
    const h = harness((spec) => spec.withHandle === "alex"
      ? {
        ok: true,
        conversationId: "1-2 + 1:2",
        messages: [
          { id: "8", conversationId: "1:2", time: "2026-10-25T11:00:00Z", senderId: "1", text: "let me talk to the team", fromMe: false, from: "alex" },
          { id: "9", conversationId: "1-2", time: "2026-10-25T10:00:00Z", senderId: "1", text: "very cool", fromMe: false, from: "alex" },
        ],
      }
      : { ok: true, conversationId: "", messages: [] });
    const r = await h.run(["twitter", "dms", "--account", "xTwo", "--with", "@alex"]);
    expect(r.code).toBe(0);
    expect(r.out.indexOf("@alex: very cool")).toBeLessThan(r.out.indexOf("@alex: let me talk to the team"));
    expect(h.calls).toEqual([{ action: "inbox", limit: 20, withHandle: "alex" }, { action: "notifications", screenName: "xTwo" }]);
    expect(r.out).toContain("hasn't liked, retweeted, replied to, quoted, mentioned or followed you");
    expect((await h.run(["twitter", "dms", "--account", "xTwo", "--with", "nobody"])).err).toContain("targetMissing");
  });
});

describe("log twitter reply, quote, like, dm", () => {
  test("without --live it is a dry run: checked, X not contacted", async () => {
    const h = harness();
    const r = await h.run(["twitter", "reply", "--account", "xTwo", "--tweet", POST_A, "--text", "love this one"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run: xTwo would reply to");
    expect(h.calls).toEqual([]);
  });

  test("--live needs who approved it, and the style and target are checked before X is called", async () => {
    const h = harness();
    expect((await h.run(["twitter", "reply", "--account", "xTwo", "--tweet", POST_A, "--text", "love this", "--live"])).err).toContain("notApproved");
    expect((await h.run(["twitter", "quote", "--account", "xTwo", "--tweet", POST_A, "--text", "Love this.", "--approvedBy", "the owner", "--live"])).err).toContain("styleFailed");
    expect((await h.run(["twitter", "like", "--account", "xTwo", "--tweet", "https://example.com/1", "--approvedBy", "the owner", "--live"])).err).toContain("tweetUrlInvalid");
    expect((await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "bob", "--text", "hey", "--approvedBy", "the owner", "--live"])).err).toContain("userIdInvalid");
    expect(h.calls).toEqual([]);
  });

  test("--live sends once with the approver, and X's answer decides", async () => {
    const h = harness((spec) => (spec.action === "reply" ? { ok: true, event: "sent", tweetId: "777" } : { ok: false, event: "dropped", code: "xSentNothing", detail: "x created no tweet" }));
    const sent = await h.run(["twitter", "reply", "--account", "xTwo", "--tweet", POST_A, "--text", "love this one", "--approvedBy", "the owner", "--live"]);
    expect(sent.code).toBe(0);
    expect(sent.out).toContain("posted https://x.com/xTwo/status/777");
    expect(h.calls[0]).toEqual({ action: "reply", live: true, approvedBy: "the owner", tweetUrl: POST_A, text: "love this one" });
    const dropped = await h.run(["twitter", "quote", "--account", "xTwo", "--tweet", POST_A, "--text", "yes", "--approvedBy", "the owner", "--live", "--json"]);
    expect(dropped.code).toBe(1);
    expect(JSON.parse(dropped.out)).toMatchObject({ event: "dropped", code: "xSentNothing", approvedBy: "the owner" });
  });

  test("post: a dry run checks the copy and the media and contacts nothing; --live uploads and posts once", async () => {
    const dir = mkdtempSync(join(tmpdir(), "logPost"));
    const clip = join(dir, "clip.mp4");
    writeFileSync(clip, Buffer.alloc(2048, 1));
    const h = harness((spec) => ({ ok: true, event: "sent", mode: "post", tweetId: "888", mediaIds: (spec.media ?? []).map((_, i) => `m${i}`) }));
    const dry = await h.run(["twitter", "post", "--account", "xTwo", "--text", "one in 173", "--media", clip]);
    expect(dry.code).toBe(0);
    expect(dry.out).toContain("dry run: xTwo would make a new post with video");
    expect(h.calls).toEqual([]);
    expect((await h.run(["twitter", "post", "--account", "xTwo", "--text", "one in 173", "--media", join(dir, "nope.mp4")])).err).toContain("mediaInvalid");
    expect((await h.run(["twitter", "post", "--account", "xTwo", "--text", "one in 173", "--media", `${clip},${clip}`])).err).toContain("alone");
    expect((await h.run(["twitter", "post", "--account", "xTwo", "--text", "One in 173.", "--approvedBy", "mandy", "--live"])).err).toContain("styleFailed");
    expect((await h.run(["twitter", "post", "--account", "xTwo", "--text", "one in 173", "--live"])).err).toContain("notApproved");
    expect(h.calls).toEqual([]);
    const sent = await h.run(["twitter", "post", "--account", "xTwo", "--text", "one in 173", "--media", clip, "--approvedBy", "mandy", "--live"]);
    expect(sent.code).toBe(0);
    expect(sent.out).toContain("posted https://x.com/xTwo/status/888");
    expect(sent.err).toContain("uploading 1 file to X first (video)");
    expect(h.calls).toEqual([{ action: "post", live: true, approvedBy: "mandy", text: "one in 173", media: [clip] }]);
  });

  test("a dm drafted on several lines goes out one message per line, --asOne as one, and a drop stops the rest", async () => {
    twitterSendDeps.profiles = () => ({});
    const h = harness(() => ({ ok: true, event: "sent", conversationId: "42-1" }));
    const dry = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "was sick meeting you\ncoffee was class"]);
    expect(dry.out).toContain("as 2 messages");
    expect(h.calls).toEqual([]);
    const sent = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "was sick meeting you\ncoffee was class", "--approvedBy", "the owner", "--live"]);
    expect(sent.code).toBe(0);
    expect(h.calls.map((c) => c.text)).toEqual(["was sick meeting you", "coffee was class"]);
    expect(h.calls.map((c) => (c as { continuesSend?: boolean }).continuesSend)).toEqual([undefined, true]);
    expect(sent.out).toContain("sent the dm as 2 messages");
    h.calls.length = 0;
    await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "was sick meeting you\ncoffee was class", "--asOne", "--approvedBy", "the owner", "--live"]);
    expect(h.calls.map((c) => c.text)).toEqual(["was sick meeting you\ncoffee was class"]);
    let n = 0;
    const dropped = harness(() => (n++ ? { ok: false, event: "throttled", code: "429", detail: "rate limited" } : { ok: true, event: "sent", conversationId: "42-1" }));
    const partial = await dropped.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "one\ntwo\nthree", "--approvedBy", "the owner", "--live"]);
    expect(partial.code).toBe(1);
    expect(dropped.calls.map((c) => c.text)).toEqual(["one", "two"]);
    expect(partial.out).toContain("1 of 3 sent");
  });

  test("a dm to an X Chat group id needs the saved PIN, and a person's id still must be digits", async () => {
    twitterSendDeps.profiles = () => ({});
    const h = harness(() => ({ ok: true, event: "sent", mode: "xchatGroup", messageId: "m1", conversationId: "g2116557730857284053" }));
    const noPin = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "g2116557730857284053", "--text", "idk", "--overGate", "--approvedBy", "the owner", "--live"]);
    expect(noPin.code).not.toBe(0);
    expect(noPin.err + noPin.out).toContain("xchatPinMissing");
    expect(h.calls).toEqual([]);
    expect((await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "x2116557730857284053", "--text", "idk", "--approvedBy", "the owner", "--live"])).err).toContain("userIdInvalid");
  });

  test("a dm to a group is checked against the group's own chat, never as a first message to a stranger", async () => {
    twitterSendDeps.profiles = () => ({});
    const group = "g4300";
    appendEvent({ platform: "twitter", account: "xTwo", conversationId: group, type: "message", with: "demoFriend", text: "who is up", eventId: "groupSaid1", sourceAt: "2026-10-26T00:00:00Z" } as never);
    const original = gateDeps.gate;
    const seen: Parameters<typeof gateDeps.gate>[1][] = [];
    gateDeps.gate = async (_context, send) => (seen.push(send), { ok: true, line: "voice gate: passed (test)" });
    try {
      const h = harness(() => ({ ok: true, event: "sent", mode: "xchatGroup", messageId: "m1", conversationId: group }));
      h.accounts.loginSecrets = (async () => ({ messengerPin: "0000" })) as never;
      const sent = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", group, "--text", "idk", "--approvedBy", "the owner", "--live"]);
      expect(sent.err + sent.out).toContain("sent");
      expect(sent.code).toBe(0);
      expect(h.calls.map((c) => [c.userId, c.text])).toEqual([[group, "idk"]]);
      expect(seen[0]).toMatchObject({ conversationId: group, userId: null, handle: null });
      expect(roomKindOf(seen[0])).toBe("group");
      expect(chatContextOf("twitter", "xTwo", seen[0] as never).messages.map((m) => m.text)).toEqual(["who is up"]);
      const person = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "hey there", "--approvedBy", "the owner", "--live"]);
      expect(person.code).toBe(0);
      expect(seen[1]).toMatchObject({ conversationId: null, userId: "42" });
      expect(roomKindOf(seen[1])).toBe("dm");
    } finally {
      gateDeps.gate = original;
    }
  });

  test("--overGate sends a dm the voice gate refused, only when given, and still refuses AI artifacts (rule 152)", async () => {
    twitterSendDeps.profiles = () => ({});
    const original = gateDeps.gate;
    let gated = 0;
    gateDeps.gate = async () => (gated++, { ok: false, refused: ">>> VOICE GATE FAILED for 42" });
    try {
      const h = harness(() => ({ ok: true, event: "sent", conversationId: "42-1" }));
      const refused = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "sick", "--approvedBy", "the owner", "--live"]);
      expect(refused.code).toBe(1);
      expect(refused.err).toContain("voiceGateFailed");
      expect(h.calls).toEqual([]);
      const over = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "sick", "--overGate", "--approvedBy", "the owner", "--live"]);
      expect(over.code).toBe(0);
      expect(over.err).toContain("--overGate");
      expect(h.calls.map((c) => c.text)).toEqual(["sick"]);
      expect(gated).toBe(1);
      const hidden = await h.run(["twitter", "dm", "--account", "xTwo", "--userId", "42", "--text", "sick​", "--overGate", "--approvedBy", "the owner", "--live"]);
      expect(hidden.code).toBe(1);
      expect(hidden.err).toContain("aiArtifacts");
    } finally {
      gateDeps.gate = original;
    }
  });

  test("--force asks the engine to go past the governor, only when given, and says what it went past", async () => {
    const h = harness(() => ({ ok: true, event: "sent", tweetId: "778", forcedPast: "cooldown active for 660s" }));
    const forced = await h.run(["twitter", "reply", "--account", "xTwo", "--tweet", POST_A, "--text", "love this one", "--approvedBy", "the owner", "--force", "--live"]);
    expect(forced.code).toBe(0);
    expect(h.calls[0]).toEqual({ action: "reply", live: true, approvedBy: "the owner", tweetUrl: POST_A, text: "love this one", force: true });
    expect(forced.out).toContain("Forced past the governor: cooldown active for 660s");
    await h.run(["twitter", "reply", "--account", "xTwo", "--tweet", POST_A, "--text", "love this one", "--approvedBy", "the owner", "--live"]);
    expect(h.calls[1].force).toBeUndefined();
  });

  test("a dead session goes back to the account store", async () => {
    const h = harness(() => ({ ok: false, event: "sessionDead", code: "sessionDead", loginState: "loggedOut", detail: "401" }));
    const r = await h.run(["twitter", "like", "--account", "xTwo", "--tweet", POST_A, "--approvedBy", "the owner", "--live"]);
    expect(r.code).toBe(1);
    expect(h.accounts.rows.socialAccounts!.find((a) => a.accountName === "xTwo")!.sessionState).toBe("loggedOut");
  });
});

function queueFiles() {
  const dir = mkdtempSync(join(tmpdir(), "twitterQueue"));
  const targets = join(dir, "targets.json");
  const lines = join(dir, "lines.json");
  writeFileSync(targets, JSON.stringify({ items: [{ handle: "alice", tweet_url: POST_A, post_text: "a" }, { handle: "bob", post_url: POST_B }, { handle: "carol", tweet_url: POST_C }] }));
  writeFileSync(lines, JSON.stringify({ messages: ["love this one", "so good", "this is the way", "so good"] }));
  return { dir, targets, lines, queue: join(dir, "queue.json") };
}

async function builtAndPlanned(h: ReturnType<typeof harness>) {
  const f = queueFiles();
  expect((await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo"])).code).toBe(0);
  expect((await h.run(["twitter", "queue", "check", f.queue])).code).toBe(0);
  expect((await h.run(["twitter", "queue", "approve", f.queue, "--by", "the owner"])).code).toBe(0);
  expect((await h.run(["twitter", "queue", "plan", f.queue, "--window", "30m", "--minGap", "60"])).code).toBe(0);
  return f;
}

describe("log twitter queue", () => {
  test("build takes the targets as JSON in the call, and refuses JSON that doesn't parse", async () => {
    const h = harness();
    const f = queueFiles();
    const given = JSON.stringify([{ handle: "alice", tweet_url: POST_A, text: "love this one" }]);
    expect((await h.run(["twitter", "queue", "build", "--targets", given, "--out", f.queue, "--account", "xTwo"])).code).toBe(0);
    expect(JSON.parse((await h.run(["twitter", "queue", "show", f.queue, "--json"])).out)).toMatchObject({ sources: ["inline"], items: [{ handle: "alice", text: "love this one" }] });
    const broken = await h.run(["twitter", "queue", "build", "--targets", "[{", "--out", join(f.dir, "other.json"), "--account", "xTwo"]);
    expect(broken.code).toBe(1);
    expect(broken.err).toContain("aren't valid JSON");
  });

  test("build pairs each target with a unique line; an edit after approve voids it", async () => {
    const h = harness();
    const f = queueFiles();
    const built = await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "@xTwo"]);
    expect(built.out).toContain("3 reply items from 3 lines");
    const queue = loadQueue(f.queue);
    expect(queue.account).toBe("xTwo");
    expect(new Set(queue.items.map((i) => i.text)).size).toBe(3);
    expect(queue.items.map((i) => i.tweetUrl)).toEqual([POST_A, POST_B, POST_C]);
    expect((await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo"])).err).toContain("never overwritten");
    await h.run(["twitter", "queue", "approve", f.queue, "--by", "the owner"]);
    const edited = loadQueue(f.queue);
    edited.items[0].text = "something else";
    saveQueue(f.queue, edited);
    await h.run(["twitter", "queue", "plan", f.queue, "--window", "30m"]);
    expect((await h.run(["twitter", "queue", "run", f.queue, "--live"])).err).toContain("queueNotApproved");
    expect(h.calls).toEqual([]);
  });

  test("check names every item that breaks the house style", async () => {
    const h = harness();
    const f = queueFiles();
    writeFileSync(f.lines, JSON.stringify(["Love this.", "so good", "fine"]));
    await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo", "--seed", "3"]);
    const r = await h.run(["twitter", "queue", "check", f.queue]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("1 failed");
    expect(r.out).toContain("styleFailed");
  });

  test("run without --live lists what it would send; X is not contacted", async () => {
    const h = harness();
    const f = await builtAndPlanned(h);
    const r = await h.run(["twitter", "queue", "run", f.queue]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("dry run: @xTwo, approved by the owner, 3 events would fire");
    expect(h.calls).toEqual([]);
  });

  test("run --live walks the machine: sent, gone, and a dropped connection is tried again", async () => {
    let carolTries = 0;
    const h = harness((spec) => {
      if (spec.tweetUrl === POST_B && spec.action === "reply") return { ok: false, event: "gone", code: "TweetNotAvailable", detail: "(385)" };
      if (spec.tweetUrl === POST_C && carolTries++ === 0) return { ok: false, event: "failed", code: "RequestsError", detail: "curl: (56) Recv failure: Connection was reset" };
      return { ok: true, event: "sent", tweetId: String(500 + h.calls.length) };
    });
    const f = await builtAndPlanned(h);
    const r = await h.run(["twitter", "queue", "run", f.queue, "--live"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("finished");
    const queue = loadQueue(f.queue);
    expect(queue.items.map((i) => i.status)).toEqual(["sent", "gone", "sent"]);
    expect(h.calls.filter((c) => c.tweetUrl === POST_C)).toHaveLength(2);
    const sends = h.calls.filter((c) => c.action !== "notifications" && c.action !== "inbox");
    expect(sends.every((c) => c.live === true && c.approvedBy === "the owner")).toBe(true);
    expect(r.err).toContain("a network error, not x refusing");
    expect(r.err).toMatch(/state +retrying/);
    expect(queueLogLines(f.queue).join("\n")).toContain("random run done: 2 replies sent, 1 skipped");
    expect(existsSync(f.queue.replace(/\.json$/, ".lock"))).toBe(false);
  });

  test("a 344 stops the run at once with X's answer and the time, and the item stays pending (rule 94)", async () => {
    const h = harness((s) => (s.action === "inbox" || s.action === "notifications" ? { ok: true, messages: [] } : { ok: false, event: "dailyLimit", code: "CouldNotTweet", detail: "(344) You have reached your daily limit" }));
    const f = await builtAndPlanned(h);
    const r = await h.run(["twitter", "queue", "run", f.queue, "--live"]);
    expect(r.code).toBe(5);
    expect(h.calls.filter((c) => c.action !== "notifications" && c.action !== "inbox")).toHaveLength(1);
    expect(loadQueue(f.queue).items.filter((i) => i.status === "pending")).toHaveLength(3);
    const log = queueLogLines(f.queue).join("\n");
    expect(log).toMatch(/STOPPED: REFUSED reply #\d+ @\S+: x answered at \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC: CouldNotTweet: \(344\)/);
    expect(log).toContain("Nothing goes out on @xTwo until the owner starts a run again");
    expect(log).not.toContain("[cooling]");
  });

  test("a dead session halts the run with exit 5 and the rest stays pending", async () => {
    const h = harness((s) => (s.action === "inbox" || s.action === "notifications" ? { ok: true, messages: [] } : { ok: false, event: "sessionDead", code: "sessionDead", loginState: "loggedOut", detail: "X answered HTTP 401" }));
    const f = await builtAndPlanned(h);
    const r = await h.run(["twitter", "queue", "run", f.queue, "--live"]);
    expect(r.code).toBe(5);
    expect(r.out).toContain("halted");
    expect(h.calls.filter((c) => c.action !== "notifications" && c.action !== "inbox")).toHaveLength(1);
    expect(loadQueue(f.queue).items.filter((i) => i.status === "pending")).toHaveLength(3);
  });

  test("plan honours --minGap as given on the command line, and refuses one that isn't a whole number", async () => {
    const h = harness();
    const f = queueFiles();
    await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo"]);
    const planned = await h.run(["twitter", "queue", "plan", f.queue, "--window", "60m", "--minGap", "600"]);
    expect(planned.out).toContain("at least 600s apart");
    const times = loadQueue(f.queue).randomRun!.events.map((e) => Date.parse(e.at)).sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(600_000);
    expect((await h.run(["twitter", "queue", "plan", f.queue, "--window", "60m", "--minGap", "ten"])).err).toContain("inputInvalid: --minGap got \"ten\"; it takes a whole number");
  });

  test("a target that carries its own text keeps it, and the rest draw from the variations", async () => {
    const h = harness();
    const f = queueFiles();
    writeFileSync(f.targets, JSON.stringify({ items: [{ handle: "alice", tweet_url: POST_A, text: "jaja alice line" }, { handle: "bob", tweet_url: POST_B }, { handle: "carol", tweet_url: POST_C, text: "jaja carol line" }] }));
    writeFileSync(f.lines, JSON.stringify(["jaja alice line", "only line left"]));
    expect((await h.run(["twitter", "queue", "build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo"])).code).toBe(0);
    expect(loadQueue(f.queue).items.map((i) => i.text)).toEqual(["jaja alice line", "only line left", "jaja carol line"]);
    const own = join(f.dir, "own.json");
    const ownQueue = join(f.dir, "ownQueue.json");
    writeFileSync(own, JSON.stringify([{ handle: "alice", tweet_url: POST_A, text: "jaja alice line" }]));
    expect((await h.run(["twitter", "queue", "build", "--targets", own, "--out", ownQueue, "--account", "xTwo"])).code).toBe(0);
  });

  test("a cancel stops a run while it waits, sending nothing more", async () => {
    let cancel = false;
    const store = fixture();
    const sent: TwitterEngineSpec[] = [];
    let clock = Date.parse("2026-10-26T01:00:00Z");
    const ctx = {
      accounts: store,
      out: () => {},
      err: () => {},
      now: () => new Date(clock),
      sleep: async (ms: number) => {
        clock += ms;
        cancel = true;
      },
      cancelled: () => cancel,
      directTwitter: (_a: unknown, spec: TwitterEngineSpec): TwitterEngineRun => {
        sent.push(spec);
        return { answer: { ok: true, event: "sent", tweetId: "1" }, refreshed: null };
      },
    };
    const f = queueFiles();
    for (const argv of [["build", "--targets", f.targets, "--variations", f.lines, "--out", f.queue, "--account", "xTwo"], ["approve", f.queue, "--by", "the owner"], ["plan", f.queue, "--window", "30m", "--start", "2026-10-26T01:10:00Z"]]) await runCli(["twitter", "queue", ...argv], ctx as never);
    const code = await runCli(["twitter", "queue", "run", f.queue, "--live"], ctx as never);
    expect(code).toBe(5);
    expect(sent).toEqual([]);
    expect(queueLogLines(f.queue).join("\n")).toContain("cancelled while waiting");
  });

  test("check on a dm queue drops anyone already in an X Chat conversation (rule 87)", async () => {
    const h = harness((spec) => (spec.action === "xchatContacts" ? { ok: true, contacts: ["42"] } : { ok: false, code: "notExpected" }));
    const f = queueFiles();
    const targets = join(f.dir, "dmTargets.json");
    writeFileSync(targets, JSON.stringify({ items: [{ handle: "newperson", user_id: "7", text: "mate we follow each other but aint chatted whats up" }, { handle: "oldfriend", user_id: "42", text: "mate we follow each other but aint chatted whats up too" }] }));
    expect((await h.run(["twitter", "queue", "build", "--targets", targets, "--out", f.queue, "--account", "xTwo", "--action", "dm"])).code).toBe(0);
    const r = await h.run(["twitter", "queue", "check", f.queue]);
    expect(h.calls).toEqual([{ action: "xchatContacts" }]);
    expect(r.out).toContain("1 dropped for a prior X Chat conversation");
    expect(r.out).toContain("dropped #2 @oldfriend");
    const queue = loadQueue(f.queue);
    expect(queue.items.find((i) => i.handle === "oldfriend")!.status).toBe("skipped");
    expect(queue.items.find((i) => i.handle === "newperson")!.status).toBe("pending");
    const skip = await h.run(["twitter", "queue", "check", f.queue, "--skipXChatCheck"]);
    expect(skip.out).toContain("0 dropped");
  });

  test("nudge is refused with no run going", async () => {
    const h = harness();
    const f = await builtAndPlanned(h);
    expect((await h.run(["twitter", "queue", "nudge", f.queue])).err).toContain("queueBusy");
  });

  test("the fingerprint is the one the controller's Python computes, so an approved controller queue stays approved", () => {
    const queue = { account: "xTwo", items: [{ n: 1, action: "reply" as const, tweetUrl: POST_A, text: "love this — ok", status: "pending" as const }, { n: 2, action: "dm" as const, userId: "42", text: "hey \"you\"", status: "pending" as const }] };
    const script = `import hashlib,json,sys;q=json.loads(sys.stdin.read());rows=[[i["n"],i["action"],i.get("tweet_url") if i["action"] in ("reply","quote") else i.get("user_id"),i["text"]] for i in q["items"]];print(hashlib.sha256(json.dumps([q["account"],rows],ensure_ascii=False).encode()).hexdigest())`;
    const controllerShape = { account: queue.account, items: [{ n: 1, action: "reply", tweet_url: POST_A, text: "love this — ok" }, { n: 2, action: "dm", user_id: "42", text: 'hey "you"' }] };
    const python = spawnSync(process.env.LOG_PYTHON || "python", ["-c", script], { input: JSON.stringify(controllerShape), encoding: "utf8", env: { ...process.env, PYTHONUTF8: "1" } });
    if (python.status !== 0) return;
    expect(fingerprint(queue)).toBe(python.stdout.trim());
  });
});

describe("the context read right before a send (rule 109)", () => {
  test("an account whose catch-up was refused holds the item: it is never sent on half its context, and X is not read for it (rule 135)", async () => {
    const before = process.env.LOG_INBOX_STATE;
    process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "behind"));
    try {
      const gap = openGap("twitter", "xTwo", "2026-11-01T00:00:00Z", "socketDropped");
      markGap(gap.id, "refused", "429: rate limited");
      const h = harness(() => ({ ok: true, event: "sent" }));
      const f = await builtAndPlanned(h);
      await h.run(["twitter", "queue", "run", f.queue, "--live"]);
      expect(h.calls.some((c) => c.action === "dm" || c.action === "reply" || c.action === "inbox" || c.action === "notifications")).toBe(false);
    } finally {
      process.env.LOG_INBOX_STATE = before;
    }
  });

  test("a message they sent since the draft, already in the .db, holds the item without reading X (rule 136)", () => {
    const before = process.env.LOG_INBOX_STATE;
    process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "context"));
    try {
      appendEvent({ platform: "twitter", account: "xTwo", conversationId: "42:99", type: "message", with: "oldfriend", text: "you about later", sourceAt: "2026-11-01T16:05:00Z", receivedAt: "2026-11-01T16:05:01Z" });
      appendEvent({ platform: "twitter", account: "xTwo", conversationId: "", type: "notification", with: "oldfriend", payload: { type: "notification", kind: "like", at: "2026-11-01T16:06:00Z", userId: "42", handle: "oldfriend" } });
      const held = chatContextOf("twitter", "xTwo", { userId: "42", handle: "oldfriend" }, "2026-11-01T16:00:00Z");
      expect(held.messages.map((m) => m.text)).toEqual(["you about later"]);
      expect(held.activity).toHaveLength(1);
      expect(chatContextOf("twitter", "xTwo", { userId: "7", handle: "someoneelse" }, "2026-11-01T16:00:00Z").messages).toEqual([]);
      appendEvent({ platform: "twitter", account: "xTwo", conversationId: "g555", type: "ownMessage", with: "oldfriend", text: "said in a group", sourceAt: "2026-11-01T16:07:00Z", receivedAt: "2026-11-01T16:07:01Z" });
      appendEvent({ platform: "twitter", account: "xTwo", conversationId: "77:99", type: "ownMessage", with: "oldfriend", text: "said to someone else", sourceAt: "2026-11-01T16:08:00Z", receivedAt: "2026-11-01T16:08:01Z" });
      expect(chatContextOf("twitter", "xTwo", { userId: "42", handle: "oldfriend" }, "2026-11-01T16:00:00Z").messages.map((m) => m.text)).toEqual(["you about later"]);
    } finally {
      process.env.LOG_INBOX_STATE = before;
    }
  });
});
