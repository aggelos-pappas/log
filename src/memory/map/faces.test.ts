import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { migrate } from "../../storage/schema/client.ts";
import { putBlob } from "../../storage/platform/index.ts";
import { savedFaceOf } from "./index.ts";

const NOW = new Date("2026-12-07T10:00:00Z");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 2, 3]);

function fresh(): Database {
  const handle = new Database(":memory:");
  migrate(handle);
  return handle;
}

function identity(handle: Database, platform: string, userId: string, fields: { handle?: string; displayName?: string } = {}): void {
  handle.prepare("INSERT INTO identities (platform, userId, handle, displayName, personId, firstSeenAt, lastSeenAt) VALUES (?, ?, ?, ?, NULL, ?, ?)").run(platform, userId, fields.handle ?? null, fields.displayName ?? null, NOW.toISOString(), NOW.toISOString());
}

function profile(handle: Database, platform: string, userId: string, avatarHash: string | null): void {
  handle.prepare("INSERT OR REPLACE INTO identityProfiles (platform, userId, avatarHash, fetchedAt) VALUES (?, ?, ?, ?)").run(platform, userId, avatarHash, NOW.toISOString());
}

describe("saved faces", () => {
  test("resolves a saved photo for a known identity with no chat at all", () => {
    const handle = fresh();
    identity(handle, "twitter", "7001", { handle: "friend" });
    profile(handle, "twitter", "7001", putBlob(handle, "avatar", PNG, NOW));
    expect(handle.prepare("SELECT count(*) n FROM chats").get()).toEqual({ n: 0 });
    expect(savedFaceOf(handle, { person: "friend", platform: "twitter" })).toBeTruthy();
    expect(savedFaceOf(handle, { person: "@Friend", platform: null })).toBeTruthy();
  });

  test("refuses the same handle on two platforms unless the platform picks one", () => {
    const handle = fresh();
    identity(handle, "twitter", "7001", { handle: "sam" });
    identity(handle, "discord", "7002", { handle: "sam" });
    const twitter = putBlob(handle, "avatar", PNG, NOW);
    const discord = putBlob(handle, "avatar", GIF, NOW);
    profile(handle, "twitter", "7001", twitter);
    profile(handle, "discord", "7002", discord);
    expect(savedFaceOf(handle, { person: "sam" })).toBeNull();
    expect(savedFaceOf(handle, { person: "sam", platform: "twitter" })).toBe(twitter);
    expect(savedFaceOf(handle, { person: "sam", platform: "discord" })).toBe(discord);
  });

  test("returns nothing for a missing or unsupported avatar blob", () => {
    const handle = fresh();
    identity(handle, "discord", "7003", { handle: "nophoto" });
    profile(handle, "discord", "7003", null);
    expect(savedFaceOf(handle, { person: "nophoto", platform: "discord" })).toBeNull();
    const bad = putBlob(handle, "avatar", new Uint8Array([1, 2, 3]), NOW);
    profile(handle, "discord", "7003", bad);
    expect(savedFaceOf(handle, { person: "nophoto", platform: "discord" })).toBeNull();
    profile(handle, "discord", "7003", "0".repeat(32));
    expect(savedFaceOf(handle, { person: "nophoto", platform: "discord" })).toBeNull();
  });

  test("does not guess between two people with the same display name", () => {
    const handle = fresh();
    identity(handle, "discord", "7004", { displayName: "Alex" });
    identity(handle, "discord", "7005", { displayName: "Alex" });
    profile(handle, "discord", "7004", putBlob(handle, "avatar", PNG, NOW));
    expect(savedFaceOf(handle, { person: "Alex", platform: "discord" })).toBeNull();
  });
});
