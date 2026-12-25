import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { db } from "../../../inbox/store/index.ts";
import { claimWatcher } from "../../../inbox/watch/index.ts";
import { recordWatcherEnd, restartWaits, watcherRows } from "../client.ts";
import { FAILED_RESTART_MS } from "../types.ts";
import type { SuperviseDeps } from "../types.ts";
import { keepWatchersOnce, localKeepDeps } from "./keep.ts";
import type { KeepDeps } from "./keep.ts";
import { localSuperviseDeps } from "./supervise.ts";

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(tmpdir(), "keep"));
});

afterEach(() => {
  delete process.env.LOG_INBOX_POLL;
});

function fakeKeep(extra: Partial<KeepDeps> = {}, supervise: Partial<SuperviseDeps> = {}): { deps: KeepDeps; did: string[] } {
  const did: string[] = [];
  const deps: KeepDeps = {
    supervise: {
      accounts: (platform) => [`${platform}Account`],
      coolingDown: () => false,
      start: (platform) => (did.push(platform), 1),
      replaceHung: () => [],
      stopStale: () => [],
      ensure: (_platform, accounts, start) => accounts.filter((a) => start(a) !== null),
      held: () => false,
      takeTurn: () => () => {},
      ...supervise,
    },
    installed: () => true,
    lease: () => true,
    describer: () => void did.push("describer"),
    graph: () => void did.push("graph"),
    ...extra,
  };
  return { deps, did };
}

describe("the keeper starts what died", () => {
  test("one platform that throws doesn't stop the others, the describer or the graph owner", () => {
    const { deps, did } = fakeKeep({}, { replaceHung: (platform) => {
      if (platform === "discord") throw new Error("broken");
      return [];
    } });
    const kept = keepWatchersOnce(deps);
    expect(kept!.problems).toEqual(["discord: broken"]);
    expect(did).toEqual(expect.arrayContaining(["twitter", "slack", "instagram", "telegram", "describer", "graph"]));
    expect(did).not.toContain("discord");
  });

  test("it does nothing without the lease, from a worktree, or with polling off", () => {
    expect(keepWatchersOnce(fakeKeep({ lease: () => false }).deps)).toBeNull();
    expect(keepWatchersOnce(fakeKeep({ installed: () => false }).deps)).toBeNull();
    process.env.LOG_INBOX_POLL = "off";
    expect(keepWatchersOnce(fakeKeep().deps)).toBeNull();
  });

  test("one of several servers takes each pass", () => {
    const lease = localKeepDeps(".").lease;
    expect([lease(), lease(), lease()]).toEqual([true, false, false]);
  });

  test("a watcher that failed waits before the next try, and one that needs a sign-in waits for it", () => {
    recordWatcherEnd("slack", "fakeTwin", "failed", "engineBroke", 1);
    expect(restartWaits("slack", "fakeTwin")).toBe(true);
    expect(restartWaits("slack", "fakeTwin", new Date(Date.now() + FAILED_RESTART_MS + 1_000))).toBe(false);
    expect(localSuperviseDeps(".").coolingDown("slack", "fakeTwin")).toBe(true);
    expect(localSuperviseDeps(".", true).coolingDown("slack", "fakeTwin")).toBe(false);
    recordWatcherEnd("slack", "fakeTwin", "signInNeeded", "sessionDead", 1);
    expect(restartWaits("slack", "fakeTwin", new Date(Date.now() + FAILED_RESTART_MS * 10))).toBe(true);
    recordWatcherEnd("slack", "fakeTwin", "stopped", "watcherGone", 1);
    expect(restartWaits("slack", "fakeTwin")).toBe(false);
  });
});

describe("a dead heartbeat never reads live", () => {
  test("a running pid with an old heartbeat reads failed, and one whose pid was reused reads stopped", () => {
    const now = Date.now();
    const started = new Date(now - 600_000).toISOString();
    expect(claimWatcher("slack", "fakeTwin", 4545, () => false, new Date(now - 300_000))).toMatchObject({ ok: true });
    db().prepare("UPDATE owners SET status = 'live', pidStartedAt = ? WHERE platform = 'slack'").run(started);
    expect(watcherRows({ platform: "slack" }, () => true, db(), () => started)[0]).toMatchObject({ state: "failed", code: "heartbeatStale", pid: 4545 });
    expect(watcherRows({ platform: "slack" }, () => true, db(), () => new Date(now).toISOString())[0]).toMatchObject({ state: "stopped", code: "watcherGone", pid: null });
  });
});
