import { beforeEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GapRow } from "../../../inbox/store/index.ts";
import { takePending } from "../../../inbox/watch/index.ts";
import type { PlatformAccount } from "../../../platformKit/session/index.ts";
import { recordSizes, sizesWanted, storeTelegramEvent, telegramCatchUp } from "./index.ts";
import type { TelegramEvent } from "./index.ts";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const GROUP = "channel:1";
const said = (id: string, extra: Partial<TelegramEvent> = {}): TelegramEvent => ({ type: "message", chat: GROUP, kind: "supergroup", title: "Probe group", id, at: "2026-12-22T11:30:00.000Z", from: "Probe Person", fromId: "user:9", fromMe: false, text: `text ${id}`, members: null, ...extra });

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "telegramLive"));
  takePending();
  storeTelegramEvent("one", said("1", { fromMe: true, at: "2026-12-22T11:00:00.000Z" }), NOW);
});

describe("a small group whose size Telegram leaves out", () => {
  test("is still told, from the last size log saw", () => {
    expect(storeTelegramEvent("one", said("2"), NOW)).toBe("kept");
    expect(storeTelegramEvent("one", said("3", { members: 12 }), NOW)).toBe("pushed");
    expect(storeTelegramEvent("one", said("4"), NOW)).toBe("pushed");
    expect(takePending().map((m) => m.text)).toEqual(["text 3", "text 4"]);
  });

  test("stays quiet once it is known to be big", () => {
    recordSizes("one", { [GROUP]: 4000 }, NOW);
    expect(storeTelegramEvent("one", said("5"), NOW)).toBe("kept");
    recordSizes("one", { [GROUP]: 12, "user:9": 1 }, NOW);
    expect(storeTelegramEvent("one", said("6"), NOW)).toBe("pushed");
  });

  test("its size is asked for once, and a catch-up uses the answer", async () => {
    expect(sizesWanted("one", NOW)).toEqual([GROUP]);
    let wanted: unknown;
    const result = await telegramCatchUp({ accountName: "one" } as PlatformAccount, { fromAt: "2026-12-22T11:10:00.000Z" } as GapRow, (_, spec) => {
      wanted = (spec as unknown as { sizesWanted: string[] }).sizesWanted;
      return { answer: { ok: true, messages: [said("7")], sizes: { [GROUP]: 12 }, channels: {}, hadPosition: true } as never, refreshed: null };
    }, NOW);
    expect(result.refused).toBeUndefined();
    expect(wanted).toEqual([GROUP]);
    expect(takePending().map((m) => m.text)).toEqual(["text 7"]);
    expect(sizesWanted("one", NOW)).toEqual([]);
  });
});

test("the Python side: every arrival order is taken in once, sizes are asked once, refusals end the watch", () => {
  const python = process.env.LOG_PYTHON || (process.platform === "win32" ? "python.exe" : "python3");
  const run = spawnSync(python, [join(import.meta.dir, "..", "..", "..", "..", "python", "platformKit", "test_pollWatch.py")], { encoding: "utf8", timeout: 110_000 });
  if (run.error) throw new Error("Python did not run: set LOG_PYTHON");
  expect(run.stderr + run.stdout).toContain("OK");
  expect(run.status).toBe(0);
}, 120_000);
