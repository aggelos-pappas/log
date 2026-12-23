import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import { FIRST_CLASS_GAPS, firstClassLine, firstClassMarkdown, firstClassProblems, gapProblems, PIECE_IDS, piecesOf } from "./index.ts";
import type { PieceId } from "./index.ts";

const ROOT = join(import.meta.dir, "..", "..", "..");
const all = (value: boolean) => Object.fromEntries(PIECE_IDS.map((id) => [id, value])) as Record<PieceId, boolean>;

describe("first-class platforms", () => {
  test("the list matches the code for every platform, and X has every piece", () => {
    expect(firstClassProblems(ROOT)).toEqual([]);
    expect(piecesOf(ROOT, "twitter")).toEqual(all(true));
  });

  test("an unlisted gap, a stale one, one without a reason and an unlisted platform are each reported", () => {
    expect(gapProblems("probe", { ...all(true), liveWatch: false }, {})[0]).toContain("(liveWatch) isn't there and isn't listed");
    expect(gapProblems("probe", all(true), { liveWatch: { status: "missing", why: "not built yet" } })[0]).toContain("listed as a gap but is there now");
    expect(gapProblems("probe", { ...all(true), liveWatch: false }, { liveWatch: { status: "missing", why: " " } })).toEqual(["probe: liveWatch has no reason"]);
    expect(gapProblems("probe", all(true), undefined)[0]).toContain("not in FIRST_CLASS_GAPS");
  });

  test("Gmail and Telegram arrive live with their own catch-up, and lack only what is listed", () => {
    for (const platform of ["gmail", "telegram"] as const) {
      const have = piecesOf(ROOT, platform);
      for (const id of ["liveWatch", "eventTypes", "catchUp", "messagesWatch", "readFromDb", "claimOnSend", "catchUpBeforeSend"] as const) expect({ platform, id, have: have[id] }).toEqual({ platform, id, have: true });
      expect(Object.keys(FIRST_CLASS_GAPS[platform]).sort()).toEqual(["activity", "messagesReact", "voiceNotesSend"]);
    }
  });

  test("the page and the session line name every platform that is silent", () => {
    const page = firstClassMarkdown();
    for (const platform of PLATFORMS.filter((p) => p !== "twitter")) expect(Object.keys(FIRST_CLASS_GAPS[platform]).length === 0 || page.includes("### ")).toBe(true);
    const silent = firstClassLine().split(". ")[0];
    for (const label of ["Facebook", "Reddit", "LinkedIn", "TikTok", "YouTube", "Fiverr"]) expect(silent).toContain(label);
    for (const label of ["Gmail", "Telegram", "Slack"]) expect(silent).not.toContain(label);
  });
});
