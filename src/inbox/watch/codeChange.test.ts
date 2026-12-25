import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CODE_SETTLE_MS, codeAfterCheck, lookAtCode, runsOldCode, startedOnOldCode } from "./index.ts";
import { db } from "../store/index.ts";

const roots: string[] = [];
const START = Date.parse("2026-12-01T00:00:00Z");
const MINUTE = 60_000;

function repoOf(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "codeChange"));
  roots.push(root);
  for (const [path, text] of Object.entries(files)) save(root, path, text, START);
  db().prepare("DELETE FROM state WHERE scope = 'watcherCode'").run();
  return root;
}

function save(root: string, path: string, text: string, at: number): void {
  const full = join(root, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, text);
  utimesSync(full, new Date(at), new Date(at));
}

const look = (root: string, at: number, settleMs = CODE_SETTLE_MS) => lookAtCode(root, "slack", new Date(at), 0, settleMs).stamp;

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("a watcher restarts only for code it runs, once it stops changing", () => {
  const files = { "src/inbox/a.ts": "one", "python/slackApi/engine.py": "one" };

  test("a test file, a file saved with no change and another platform's code change nothing", () => {
    const root = repoOf(files);
    const stamp = look(root, START);
    save(root, "src/inbox/a.test.ts", "new test", START + MINUTE);
    save(root, "python/slackApi/test_engine.py", "new test", START + MINUTE);
    save(root, "src/inbox/a.ts", "one", START + MINUTE);
    save(root, "python/discordApi/engine.py", "two", START + MINUTE);
    for (const at of [1, 2, 20, 40]) expect(look(root, START + at * MINUTE)).toBe(stamp);
  });

  test("a burst of edits is one change, dated from the last edit seen", () => {
    const root = repoOf(files);
    const stamp = look(root, START);
    for (let i = 1; i <= 12; i++) {
      save(root, "src/inbox/a.ts", `edit ${i}`, START + i * 5 * MINUTE);
      expect(look(root, START + i * 5 * MINUTE)).toBe(stamp);
    }
    const last = START + 60 * MINUTE;
    expect(look(root, last + CODE_SETTLE_MS - 1)).toBe(stamp);
    expect(look(root, last + CODE_SETTLE_MS)).toBe(last);
    expect(look(root, last + 5 * CODE_SETTLE_MS)).toBe(last);
  });

  test("an edit undone before it settled changes nothing, a removed file does", () => {
    const root = repoOf(files);
    const stamp = look(root, START);
    save(root, "src/inbox/a.ts", "two", START + MINUTE);
    look(root, START + MINUTE);
    save(root, "src/inbox/a.ts", "one", START + 2 * MINUTE);
    expect(look(root, START + 60 * MINUTE)).toBe(stamp);
    rmSync(join(root, "src/inbox/a.ts"));
    look(root, START + 61 * MINUTE);
    expect(look(root, START + 71 * MINUTE)).toBe(START + 61 * MINUTE);
  });

  test("a file changed away and back between two looks starts the wait again", () => {
    const root = repoOf(files);
    const stamp = look(root, START);
    save(root, "src/inbox/a.ts", "two", START + MINUTE);
    look(root, START + MINUTE);
    save(root, "src/inbox/a.ts", "one", START + 8 * MINUTE);
    save(root, "src/inbox/a.ts", "two", START + 9 * MINUTE);
    expect(look(root, START + 12 * MINUTE)).toBe(stamp);
    expect(look(root, START + 22 * MINUTE)).toBe(START + 12 * MINUTE);
  });

  test("asked for at once, new code doesn't wait, and code that is the same still changes nothing", () => {
    const root = repoOf(files);
    const stamp = look(root, START);
    expect(look(root, START + MINUTE, 0)).toBe(stamp);
    save(root, "src/inbox/a.ts", "two", START + MINUTE);
    expect(look(root, START + 2 * MINUTE, 0)).toBe(START + 2 * MINUTE);
  });

  test("a watcher that started in the middle of an edit later undone is the only one restarted", () => {
    const root = repoOf(files);
    look(root, START);
    look(root, START + MINUTE - 1);
    save(root, "src/inbox/a.ts", "two", START + MINUTE);
    look(root, START + 2 * MINUTE);
    save(root, "src/inbox/a.ts", "one", START + 4 * MINUTE);
    look(root, START + 5 * MINUTE);
    const old = (at: number) => runsOldCode(root, "slack", new Date(START + at * MINUTE), 0);
    expect(old(6)(START + 3 * MINUTE)).toBe(false);
    expect([0.5, 3, 6].map((m) => old(15)(START + m * MINUTE))).toEqual([false, true, false]);
  });

  test("a watcher that started between two edits that changed nothing is left alone", () => {
    const root = repoOf(files);
    look(root, START);
    save(root, "src/inbox/a.ts", "two", START + MINUTE);
    look(root, START + 2 * MINUTE);
    save(root, "src/inbox/a.ts", "one", START + 3 * MINUTE);
    for (const at of [4, 5, 17, 19]) look(root, START + at * MINUTE);
    save(root, "src/inbox/a.ts", "one", START + 20 * MINUTE);
    look(root, START + 21 * MINUTE);
    const old = runsOldCode(root, "slack", new Date(START + 31 * MINUTE), 0);
    expect([1.5, 18, 19.5].map((m) => old(START + m * MINUTE))).toEqual([true, false, true]);
  });

  test("a row the last version wrote, with one edit instead of a list, still reads", () => {
    const root = repoOf(files);
    look(root, START);
    db().prepare("UPDATE state SET body = json_set(body, '$.undone', json('{\"from\":1,\"to\":2}')) WHERE scope = 'watcherCode'").run();
    expect(lookAtCode(root, "slack", new Date(START + MINUTE), 0, CODE_SETTLE_MS).undone).toEqual([]);
  });

  test("a clock set back never makes a change wait longer than the settle time from then", () => {
    const first = { hash: "old", stamp: 1, seen: { hash: "new", since: START, from: START }, undone: [] };
    const back = codeAfterCheck(first, "new", START - 60 * MINUTE, CODE_SETTLE_MS, false, START);
    expect(back.seen?.since).toBe(START - 60 * MINUTE);
    expect(codeAfterCheck(back, "new", START - 50 * MINUTE, CODE_SETTLE_MS, false, START - 60 * MINUTE)).toMatchObject({ hash: "new", stamp: START - 60 * MINUTE, seen: null });
  });

  test("over random edits, watchers and looks: none while the code is still changing, and the last code always gets run", () => {
    let seed = 605;
    const roll = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 5000; round++) {
      let at = START;
      let disk = "0";
      let kept: ReturnType<typeof codeAfterCheck> = { hash: disk, stamp: at, seen: null, undone: [] };
      let owner = { code: disk, startedAt: at };
      let lastLook = at;
      let savedAt = 0;
      let saved = false;
      let restarts = 0;
      let startedClean = true;
      const check = () => {
        kept = codeAfterCheck(kept, disk, at, CODE_SETTLE_MS, saved, lastLook);
        lastLook = at;
        saved = false;
        if (!startedOnOldCode(kept, owner.startedAt, at, CODE_SETTLE_MS)) return;
        expect(at - savedAt).toBeGreaterThanOrEqual(CODE_SETTLE_MS);
        expect(startedClean && owner.startedAt >= kept.stamp).toBe(false);
        owner = { code: disk, startedAt: at };
        startedClean = true;
        restarts++;
      };
      const wait = (ms: number) => {
        at += ms;
        check();
      };
      const first = roll(5);
      for (let step = 0; step < 25; step++) {
        at += 1 + roll(6 * MINUTE);
        const what = first === 4 ? 4 : roll(5);
        if (what === 0) {
          [disk, savedAt, saved] = [String(roll(3)), at, true];
          if (owner.startedAt >= lastLook) startedClean = false;
        } else if (what === 1) {
          owner = { code: disk, startedAt: at };
          startedClean = disk === kept.hash && !saved && kept.seen === null;
        }
        else check();
      }
      for (let i = 0; i < 3; i++) wait(CODE_SETTLE_MS);
      expect(owner.code).toBe(disk);
      if (first === 4) expect(restarts).toBe(0);
      const settled = owner.startedAt;
      wait(CODE_SETTLE_MS);
      expect(owner.startedAt).toBe(settled);
    }
  });
});
