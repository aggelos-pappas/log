import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import type { TwitterEngineRun, TwitterEngineSpec, TwitterSessionAnswer } from "../../twitter/account/session/index.ts";
import { accountQueuePath, loadAccountQueue } from "../../twitter/queue/one/index.ts";
import { heldQueueLocks, queueLogLines, waitingIncoming } from "../../twitter/queue/store/index.ts";
import { runCli } from "../runner/index.ts";
import type { CommandContext } from "../runner/types.ts";
import { ownActivityDeps } from "./helpers/queue.ts";
import { gateDeps } from "./helpers/voice.ts";

const START = Date.parse("2026-11-14T10:00:00Z");
const root = mkdtempSync(join(tmpdir(), "oneQueue"));
const saved = { gate: gateDeps.gate, inbox: process.env.LOG_INBOX_STATE, db: process.env.LOG_DB, queues: process.env.LOG_QUEUES_DIR, refresh: ownActivityDeps.refresh, changes: ownActivityDeps.changes };

let clock = START;
let sent: { to: string; text: string; at: number }[] = [];

interface Hooks {
  onSleep?: () => void | Promise<void>;
  answer?: (spec: TwitterEngineSpec) => TwitterSessionAnswer | null;
  cancelled?: () => boolean;
}

async function log(argv: string[], hooks: Hooks = {}): Promise<{ code: number; out: string }> {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "xOne", accountName: "xOne", platform: "TWITTER", cookies: { auth_token: "a".repeat(40), ct0: "b".repeat(40) }, proxy: null });
  const out: string[] = [];
  const context: Partial<CommandContext> = {
    accounts: store,
    out: (line) => out.push(line),
    err: (line) => out.push(line),
    now: () => new Date(clock),
    sleep: async (ms) => {
      clock += ms;
      await hooks.onSleep?.();
    },
    ...(hooks.cancelled ? { cancelled: hooks.cancelled } : {}),
    directTwitter: (_account, spec): TwitterEngineRun => {
      const answer = hooks.answer?.(spec) ?? { ok: true, event: "sent", conversationId: `${spec.userId}-1`, messageId: `m${sent.length}` };
      if (answer.ok && spec.action !== "xchatContacts") sent.push({ to: String(spec.userId ?? spec.tweetUrl), text: String(spec.text), at: clock });
      return { answer: { loginState: "loggedIn", ...answer }, refreshed: null } as TwitterEngineRun;
    },
  };
  const code = await runCli(["twitter", "queue", ...argv], context as CommandContext);
  return { code, out: out.join("\n") };
}

const WORDS: Record<string, string> = { wren: "saw your parser post how long did it take", finch: "that login page looks sick", sparrow: "do you still ship every friday", kingfisher: "your talk about queues was mad" };
const ID: Record<string, string> = { wren: "7400", finch: "7501", sparrow: "7702", kingfisher: "7903" };
const people = (...names: string[]) => JSON.stringify(names.map((name) => ({ handle: name, user_id: ID[name], text: WORDS[name] })));
const send = (targets: string, ...more: string[]) => ["send", "--account", "xOne", "--targets", targets, "--by", "fakeOwner", ...more];
const queue = () => loadAccountQueue("xOne", new Date(clock));
const statuses = () => queue().items.map((i) => i.status);

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(root, "state"));
  process.env.LOG_QUEUES_DIR = mkdtempSync(join(root, "queues"));
  delete process.env.LOG_DB;
  clock = START;
  sent = [];
  ownActivityDeps.refresh = async () => ({ ok: true, fresh: true, added: 0 });
  ownActivityDeps.changes = () => [];
  gateDeps.gate = async (_context, asked) => ({ ok: true, line: `voice gate: passed for ${asked.to} (test)` });
});

afterAll(() => {
  gateDeps.gate = saved.gate;
  ownActivityDeps.refresh = saved.refresh;
  ownActivityDeps.changes = saved.changes;
  for (const [key, value] of [["LOG_INBOX_STATE", saved.inbox], ["LOG_DB", saved.db], ["LOG_QUEUES_DIR", saved.queues]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    rmSync(root, { recursive: true, force: true });
  } catch {}
});

describe("one send, one queue per account", () => {
  test("a dry run shows who gets what, saves nothing and sends nothing", async () => {
    const dry = await log(send(people("wren", "finch")));
    expect(dry.code).toBe(0);
    expect(dry.out).toContain(WORDS.wren!);
    expect(queue().items).toEqual([]);
    expect(sent).toEqual([]);
  });

  test("live sends everyone once, at least minGap apart, and gives the lock back", async () => {
    const run = await log(send(people("wren", "finch", "sparrow"), "--live"));
    expect(run.code).toBe(0);
    expect(sent).toHaveLength(3);
    expect(new Set(sent.map((s) => s.to)).size).toBe(3);
    const times = sent.map((s) => s.at / 1000);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(119);
    expect(heldQueueLocks(() => true)).toEqual([]);
  });

  test("the same words to the same person are never sent twice", async () => {
    await log(send(people("wren"), "--live"));
    const again = await log(send(people("wren"), "--live"));
    expect(again.out).toContain("nothing new to send");
    expect(sent).toHaveLength(1);
  });

  test("a send while a run is going joins it: one run, everyone once, the gap kept", async () => {
    let joined: Promise<{ code: number; out: string }> | null = null;
    const run = await log(send(people("wren", "finch"), "--live"), {
      onSleep: () => {
        if (sent.length === 1 && !joined) joined = log(send(people("sparrow"), "--live"));
      },
    });
    expect(run.code).toBe(0);
    expect((await joined!).out).toContain("handed to the run already going");
    expect(sent).toHaveLength(3);
    expect(queue().items).toHaveLength(3);
    const times = sent.map((s) => s.at / 1000);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(119);
    expect(waitingIncoming(accountQueuePath("xOne"))).toBe(0);
  });

  test("newer words replace the ones still waiting, even while the run waits on them", async () => {
    let changed: Promise<unknown> | null = null;
    const newer = JSON.stringify([{ handle: "wren", user_id: "7400", text: "yo wren newer words" }]);
    const run = await log(send(people("wren"), "--live"), { onSleep: () => void (changed ??= log(send(newer, "--live"))) });
    await changed;
    expect(run.code).toBe(0);
    expect(sent.map((s) => s.text)).toEqual(["yo wren newer words"]);
    expect(statuses()).toEqual(["skipped", "sent"]);
  });

  test("one dropped while the run waits on it is never sent, and the run goes on", async () => {
    let dropped: Promise<unknown> | null = null;
    const run = await log(send(people("wren", "finch"), "--live"), {
      onSleep: () => {
        if (dropped) return;
        const first = [...queue().randomRun!.events].sort((a, b) => a.at.localeCompare(b.at))[0]!;
        dropped = log(["drop", "--account", "xOne", "--n", String(first.n), "--by", "fakeOwner"]);
      },
    });
    await dropped;
    expect(run.code).toBe(0);
    expect(sent).toHaveLength(1);
    expect(statuses().sort()).toEqual(["sent", "skipped"]);
  });

  test("X refusing stops everything, what was handed over included, until the waiting ones are asked for", async () => {
    let joined: Promise<unknown> | null = null;
    const refuses = () => ({ ok: false, code: "rateLimited", detail: "X answered 429" }) as TwitterSessionAnswer;
    const run = await log(send(people("wren", "finch"), "--live"), {
      answer: () => {
        joined = log(send(people("sparrow"), "--live"));
        return refuses();
      },
    });
    await joined;
    expect(run.code).not.toBe(0);
    expect(sent).toEqual([]);
    expect(waitingIncoming(accountQueuePath("xOne"))).toBe(0);
    expect(statuses()).toEqual(["pending", "pending", "pending"]);

    const other = await log(send(people("kingfisher"), "--live"));
    expect(other.out).toContain("3 left waiting by a stopped run");
    expect(sent.map((s) => s.text)).toEqual([WORDS.kingfisher!]);

    const resumed = await log(send("waiting", "--live"));
    expect(resumed.code).toBe(0);
    expect(sent).toHaveLength(4);
    expect(statuses()).toEqual(["sent", "sent", "sent", "sent"]);
  });

  test("the same send again after a stop carries on, and nobody hears it twice", async () => {
    await log(send(people("wren", "finch"), "--live"), { cancelled: () => sent.length === 1 });
    expect(sent).toHaveLength(1);
    clock += 3_600_000;
    const again = await log(send(people("wren", "finch"), "--live"));
    expect(again.code).toBe(0);
    expect(sent).toHaveLength(2);
    expect(new Set(sent.map((s) => s.to)).size).toBe(2);
  });

  test("a held one is sent once it is sent again with new words", async () => {
    gateDeps.gate = async (_c, asked) => (asked.text.includes("newer") ? { ok: true, line: "passed" } : { ok: false, refused: ">>> VOICE GATE FAILED\n- not his words" }) as never;
    await log(send(people("wren"), "--live"));
    expect(statuses()).toEqual(["held"]);
    expect((await log(["show", "--account", "xOne"])).out).toContain("not his words");
    await log(send(JSON.stringify([{ handle: "wren", user_id: "7400", text: "yo wren newer words" }]), "--live"));
    expect(statuses()).toEqual(["skipped", "sent"]);
  });

  test("--newPeopleOnly leaves out anyone already in a conversation", async () => {
    const run = await log(send(people("wren", "finch"), "--live", "--newPeopleOnly"), { answer: (spec) => (spec.action === "xchatContacts" ? ({ ok: true, contacts: ["7400"] } as never) : null) });
    expect(run.code).toBe(0);
    expect(sent.map((s) => s.text)).toEqual([WORDS.finch!]);
  });

  test("two at once in one list, no words, or a queue to name are refused", async () => {
    const twice = JSON.stringify([{ handle: "wren", user_id: "7400", text: "yo" }, { handle: "wren", user_id: "7400", text: "yo again" }]);
    expect((await log(send(twice, "--live"))).out).toContain("in the list twice");
    expect((await log(send(JSON.stringify([{ handle: "wren", user_id: "7400" }]), "--live"))).out).toContain("no text");
    expect((await log(["show", "mine.json", "--account", "xOne"])).code).toBe(1);
    expect(sent).toEqual([]);
    expect(queueLogLines(accountQueuePath("xOne"))).toEqual([]);
  });
});
