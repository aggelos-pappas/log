import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db, openGap } from "../../../inbox/store/index.ts";
import { saveCursor, saveDeferred } from "../../../indexPass/index.ts";
import { behindLines, behindNow, searchBehind, searchBehindDeps } from "./behind.ts";

const saved = { ...searchBehindDeps };

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "behind"));
  searchBehindDeps.accounts = (platform) => (platform === "discord" ? ["fakeGuild"] : []);
  searchBehindDeps.live = () => true;
});

afterEach(() => void Object.assign(searchBehindDeps, saved));

function say(id: string, text = "hello there"): void {
  db().prepare("INSERT OR IGNORE INTO chats (chatId, platform, account, conversationId, kind, lastMessageAt, lastMessageAtMs) VALUES ('c1', 'discord', 'fakeGuild', '111', 'dm', ?, 1)").run("2026-12-22T03:00:00.000Z");
  db().prepare("INSERT INTO messages (messageKey, platformMessageId, chatId, senderPlatform, senderUserId, fromOwner, sentAt, sentAtMs, text, source, receivedAt) VALUES (?, ?, 'c1', 'discord', '9', 0, '2026-12-22T03:00:00.000Z', 1, ?, 'live', '2026-12-22T03:00:00.000Z')").run(`k${id}`, id, text);
}

function index(ids: string[]): void {
  db().prepare("INSERT INTO searchChunks (id, platform, account, conversationId, withWho, place, at, messageIds, text, model, vector) VALUES ('x', 'discord', 'fakeGuild', '111', '[]', NULL, NULL, ?, 't', 'm', x'00')").run(JSON.stringify(ids));
}

describe("log search says when its data is behind", () => {
  test("nothing is said when the watcher is live, no gap is open and every message is indexed", () => {
    say("1");
    index(["1"]);
    expect(searchBehind()).toEqual([]);
  });

  test("a saved message the index doesn't hold is counted, one with no text is not", () => {
    say("1");
    say("2");
    say("3", " ");
    index(["1"]);
    expect(searchBehind()).toMatchObject([{ platform: "discord", reason: "notIndexed", messages: 1 }]);
  });

  test("a dead watcher and an open gap are both told, and a filter leaves other accounts out", () => {
    openGap("discord", "fakeGuild", "2026-12-22T02:45:00.000Z", "noOwner");
    expect(searchBehind()).toMatchObject([{ reason: "catchingUp", since: "2026-12-22T02:45:00.000Z" }]);
    searchBehindDeps.live = () => false;
    expect(searchBehind()).toMatchObject([{ reason: "noLiveOwner", since: "2026-12-22T02:45:00.000Z" }]);
    expect(searchBehind({ platform: "slack" })).toMatchObject([{ platform: "slack", reason: "notWatched" }]);
    expect(searchBehind({ account: "someoneElse" })).toMatchObject([{ account: "someoneElse", reason: "notWatched" }]);
  });

  test("a signed-out account and a platform with no watcher are told, with their unindexed messages", () => {
    say("1");
    searchBehindDeps.accounts = () => [];
    expect(searchBehind({ platform: "discord" })).toMatchObject([{ reason: "signedOut" }, { reason: "notIndexed", messages: 1 }]);
    db().prepare("INSERT INTO chats (chatId, platform, account, conversationId, kind, lastMessageAt, lastMessageAtMs) VALUES ('g1', 'linkedin', 'fakeBox', '5', 'dm', '2026-12-22T03:00:00.000Z', 1)").run();
    expect(searchBehind({ platform: "linkedin" })).toMatchObject([{ reason: "notWatched", since: "2026-12-22T03:00:00.000Z" }]);
    expect(behindLines(searchBehind())).toHaveLength(2);
  });

  test("a message the cursor passed while its account was signed out still counts", () => {
    say("1");
    const seq = (db().prepare("SELECT MAX(seq) AS n FROM messages").get() as { n: number }).n;
    saveCursor(db(), seq, 1);
    expect(searchBehind()).toEqual([]);
    saveDeferred(db(), { c1: { from: 0, through: seq } }, 1);
    expect(searchBehind()).toMatchObject([{ reason: "notIndexed", messages: 1 }]);
  });

  test("a check that fails says so instead of saying nothing", () => {
    searchBehindDeps.accounts = () => {
      throw new Error("unreadable");
    };
    expect(behindNow({})).toMatchObject([{ reason: "unknown" }]);
  });
});
