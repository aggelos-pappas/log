import { beforeEach, describe, expect, test } from "bun:test";
import { announceLateGaps, claimWatcher, takeAlerts } from "./index.ts";
import { db, GAP_ANNOUNCE_MS, markGap, openGap, openGapOf } from "../store/index.ts";
import { readPending } from "../pending/index.ts";

const START = Date.parse("2026-12-01T00:00:00Z");
const at = (ms: number) => new Date(START + ms);
const iso = (ms: number) => at(ms).toISOString();
const said = () => (db().prepare("SELECT detail FROM alerts WHERE kind = 'gapOpened' ORDER BY id").all() as { detail: string }[]).map((r) => r.detail);

beforeEach(() => {
  for (const table of ["gaps", "alerts", "owners"]) db().exec(`DELETE FROM ${table}`);
  db().exec("DELETE FROM state WHERE scope = 'gapAnnounced'");
});

describe("only a gap that lasts is announced", () => {
  test("a drop that is caught up in seconds says nothing and stays in gaps", () => {
    const gap = openGap("twitter", "quiet", iso(-42 * 60_000), "socketDropped", at(0));
    markGap(gap.id, "catchingUp");
    markGap(gap.id, "closed", "nothing missed", 0, at(4_500));
    expect(announceLateGaps(at(GAP_ANNOUNCE_MS * 2))).toBe(0);
    expect(said()).toEqual([]);
    expect(db().prepare("SELECT status, reason FROM gaps").all()).toEqual([{ status: "closed", reason: "socketDropped" }]);
  });

  test("one still open after two minutes is announced once, with the drop and the last event apart", () => {
    openGap("twitter", "quiet", iso(-42 * 60_000), "socketDropped", at(0));
    expect(announceLateGaps(at(GAP_ANNOUNCE_MS - 1))).toBe(0);
    expect(announceLateGaps(at(GAP_ANNOUNCE_MS))).toBe(1);
    expect(announceLateGaps(at(GAP_ANNOUNCE_MS * 9))).toBe(0);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain(`the connection closed at ${iso(0)}`);
    expect(said()[0]).toContain(`The last event before it closed was at ${iso(-42 * 60_000)}`);
  });

  test("a restart in seconds says nothing, one after a long time with nothing watching is said at once and once", () => {
    openGap("slack", "short", iso(-13_000), "ownerRestarted", at(0));
    expect(said()).toEqual([]);
    openGap("slack", "long", iso(-3 * 3_600_000), "ownerRestarted", at(0));
    expect(said()).toHaveLength(1);
    expect(said()[0]).toContain(`nothing was watching from ${iso(-3 * 3_600_000)} to ${iso(0)}`);
    expect(announceLateGaps(at(GAP_ANNOUNCE_MS))).toBe(1);
    expect(said()[1]).toContain("slack short");
  });

  test("a reader's alerts bring the late gap with them", () => {
    takeAlerts("gapReader");
    openGap("discord", "late", new Date(Date.now() - 10 * 60_000).toISOString(), "socketDropped", new Date(Date.now() - 5 * 60_000));
    const alerts = takeAlerts("gapReader");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toStartWith("!!! GAPOPENED discord late");
  });
});

describe("the second watcher line is said only when one was refused", () => {
  test("a gap alone comes without it, a refused watcher with it", () => {
    readPending("lineReader");
    openGap("discord", "late", new Date(Date.now() - 3_600_000).toISOString(), "noOwner");
    expect(readPending("lineReader").text).not.toContain("ONE PROCESS PER ACCOUNT");
    claimWatcher("slack", "twice", 4545, () => false);
    claimWatcher("slack", "twice", 4646, () => true, new Date(), () => null);
    expect(readPending("lineReader").text).toContain("ONE PROCESS PER ACCOUNT");
  });
});

describe("a process that reads no inbox has no gap", () => {
  test("the describer opens none, and one left from before is closed", () => {
    claimWatcher("model", "describer", 4545, () => false, at(0));
    openGap("model", "describer", iso(-1000), "ownerRestarted", at(0));
    claimWatcher("model", "describer", 4646, () => false, at(60_000));
    expect(openGapOf("model", "describer")).toBeNull();
    claimWatcher("model", "describer", 4747, () => false, at(120_000));
    expect((db().prepare("SELECT COUNT(*) AS n FROM gaps").get() as { n: number }).n).toBe(1);
  });
});
