import { beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eventsAfter } from "../../inbox/store/index.ts";
import type { GapRow } from "../../inbox/store/index.ts";
import { inboxContext, replySteps, takePending } from "../../inbox/watch/index.ts";
import { waitingOf, lastWordOf } from "../../inbox/lastWord/index.ts";
import type { PlatformAccount, PlatformEngineSpec } from "../session/index.ts";
import { feedCatchUp, feedPosition, recordFeedPosition, storeFeedEvent } from "./index.ts";
import type { FeedEvent } from "./index.ts";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const at = (minute: number) => new Date(Date.UTC(2026, 11, 22, 11, minute)).toISOString();
const email = (id: string, extra: Partial<FeedEvent> = {}): FeedEvent => ({ type: "message", chat: "thread-f:1", id, at: at(1), from: "Probe Person", fromId: "person@example.com", fromMe: false, text: `text ${id}`, title: "Subject one", ...extra });
const account = { accountName: "gmailOne" } as PlatformAccount;
const gap = (minute: number) => ({ fromAt: at(minute) }) as GapRow;

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "inboxFeed"));
  takePending();
});

describe("a polled platform's messages", () => {
  test("a person's reaches the inbox once, however many times it is read", () => {
    expect(storeFeedEvent("gmail", "gmailOne", email("m1"), NOW)).toBe("pushed");
    storeFeedEvent("gmail", "gmailOne", email("m1"), NOW, "catchUp");
    const waiting = takePending();
    expect(waiting.map((m) => m.text)).toEqual(["text m1"]);
    const said = inboxContext(waiting)!;
    expect(said).toContain("NEW EMAIL (1)");
    expect(said).toContain('Probe Person on gmail gmailOne, "Subject one"');
    storeFeedEvent("gmail", "gmailOne", email("m1"), NOW, "catchUp");
    expect(takePending()).toEqual([]);
  });

  test("a quiet one is kept without waking anyone, and an automated sender never waits on the owner", () => {
    expect(storeFeedEvent("gmail", "gmailOne", email("m2", { quiet: true, bot: true, fromId: "news@example.com" }), NOW)).toBe("kept");
    expect(takePending()).toEqual([]);
    expect(eventsAfter(0).filter((e) => e.type === "message").length).toBe(1);
    const words = waitingOf(lastWordOf({ platform: "gmail" })).waiting;
    expect(words.map((w) => w.owed?.tier)).toEqual(["noise"]);
  });

  test("the owner's own is kept as his, never told back to him", () => {
    expect(storeFeedEvent("gmail", "gmailOne", email("m3", { fromMe: true }), NOW)).toBe("own");
    expect(takePending()).toEqual([]);
    expect(eventsAfter(0).map((e) => e.type)).toContain("ownMessage");
  });

  test("the position only moves forward", () => {
    recordFeedPosition("gmail", "gmailOne", { type: "open", position: 1000 }, NOW);
    recordFeedPosition("gmail", "gmailOne", { type: "open", position: 500 }, NOW);
    expect(feedPosition("gmail", "gmailOne")).toBe(1000);
  });

  test("catch-up asks from the earlier of the position and the gap, and a refusal moves nothing", async () => {
    recordFeedPosition("gmail", "gmailOne", email("live", { at: at(30) }), NOW);
    const asked: unknown[] = [];
    const read = (answer: object) => (_: PlatformAccount, spec: PlatformEngineSpec) => {
      asked.push((spec as unknown as { since: number }).since);
      return { answer: answer as never, refreshed: null };
    };
    const refused = await feedCatchUp("gmail", account, gap(10), read({ ok: false, code: "gmailThrottled", detail: "slow down" }), NOW);
    expect(refused.refused).toContain("gmailThrottled");
    expect(feedPosition("gmail", "gmailOne")).toBe(Date.parse(at(30)));
    const done = await feedCatchUp("gmail", account, gap(10), read({ ok: true, messages: [email("late", { at: at(12) })], position: Date.parse(at(40)) }), NOW);
    expect(done.appended).toBe(1);
    expect(asked).toEqual([Date.parse(at(10)), Date.parse(at(10))]);
    expect(takePending().map((m) => m.text)).toEqual(["text late"]);
    expect(feedPosition("gmail", "gmailOne")).toBe(Date.parse(at(40)));
  });

  test("the first run starts from now and brings in no older email", async () => {
    let since: unknown = "unset";
    await feedCatchUp("gmail", account, gap(0), (_, spec) => {
      since = (spec as unknown as { since: unknown }).since;
      return { answer: { ok: true, messages: [], position: Date.parse(at(50)) } as never, refreshed: null };
    }, NOW);
    expect(since).toBeNull();
    expect(feedPosition("gmail", "gmailOne")).toBe(Date.parse(at(50)));
  });

  test("a platform with no steps of its own gets the shared tools, never X's", () => {
    expect(replySteps("gmail", "gmailOne")).toContain("gmailReplyLive");
    expect(replySteps("fiverr", "x")).toContain("messagesSendLive");
    expect(replySteps("fiverr", "x")).not.toContain("twitter");
    expect(replySteps("twitter", "x")).toContain("twitterDmLive");
  });
});
