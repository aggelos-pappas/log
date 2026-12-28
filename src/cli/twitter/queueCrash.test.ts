import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { marketplaceFixture } from "../../accounts/store/index.ts";
import { claimChat, claimsOn, releaseChat } from "../../inbox/claims/index.ts";
import { db, dbPath } from "../../inbox/store/index.ts";
import type { TwitterEngineRun, TwitterEngineSpec, TwitterSessionAnswer } from "../../twitter/account/session/index.ts";
import { approveQueue, buildQueue, loadQueue, saveQueue } from "../../twitter/queue/plan/index.ts";
import { runCli } from "../runner/index.ts";
import type { CommandContext } from "../runner/types.ts";
import { gateReasons, ownActivityDeps } from "./helpers/queue.ts";
import { gateDeps } from "./helpers/voice.ts";

const START = Date.parse("2026-11-14T10:00:00Z");
const LINES = ["yo lad", "hows the tool going", "i made a new one", "want a look", "its free"];
const FIRST = "4300";
const SECOND = "4301";

const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();

const saved = { gate: gateDeps.gate, inbox: process.env.LOG_INBOX_STATE, db: process.env.LOG_DB };
let root = "";
let clock = START;
let sent: string[] = [];
let err: string[] = [];
let locker: Database | null = null;

const lock = () => {
  locker = new Database(dbPath());
  locker.exec("BEGIN IMMEDIATE");
};

const unlock = () => {
  locker?.exec("ROLLBACK");
  locker?.close();
  locker = null;
};

function madeUpQueue(): string {
  const built = buildQueue({ account: "xQueue", action: "dm", targets: [{ handle: "fakeBird", userId: FIRST, text: LINES.join("\n") }, { handle: "fakeFinch", userId: SECOND, text: "yo made a free tool" }], lines: [], sources: [], seed: 1, now: new Date(START) });
  built.randomRun = { planned: at(0), window: "1h", minGap: 30, events: [{ n: 1, kind: "reply", at: at(10) }, { n: 2, kind: "reply", at: at(200) }] };
  const path = join(mkdtempSync(join(root, "q")), "madeUp.json");
  writeFileSync(path, JSON.stringify(approveQueue(built, "fakeOwner", new Date(START))));
  return path;
}

async function run(path: string, hooks: { onSleep?: () => void; answer?: (spec: TwitterEngineSpec) => TwitterSessionAnswer | null } = {}): Promise<number> {
  const store = marketplaceFixture();
  store.rows.socialAccounts!.push({ id: "xQueue", accountName: "xQueue", platform: "TWITTER", cookies: { auth_token: "a".repeat(40), ct0: "b".repeat(40) }, proxy: null });
  const context: Partial<CommandContext> = {
    accounts: store,
    out: () => {},
    err: (line) => err.push(line),
    now: () => new Date(clock),
    sleep: async (ms) => {
      clock += ms;
      hooks.onSleep?.();
    },
    directTwitter: (_account, spec): TwitterEngineRun => {
      const answer = hooks.answer?.(spec) ?? { ok: true, event: "sent", conversationId: `${spec.userId}-1`, messageId: `m${sent.length}` };
      if (answer.ok) sent.push(`${spec.userId}: ${spec.text}`);
      return { answer: { loginState: "loggedIn", ...answer }, refreshed: null } as TwitterEngineRun;
    },
  };
  return runCli(["twitter", "queue", "run", path, "--live"], context as CommandContext);
}

const everyLine = LINES.map((line) => `${FIRST}: ${line}`);

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "queueCrash"));
});

beforeEach(() => {
  process.env.LOG_INBOX_STATE = mkdtempSync(join(root, "state"));
  delete process.env.LOG_DB;
  clock = START;
  sent = [];
  err = [];
  ownActivityDeps.refresh = async () => ({ ok: true, fresh: true, added: 0 });
  ownActivityDeps.changes = () => [];
  gateDeps.gate = async (_context, send) => ({ ok: true, line: `voice gate: passed for ${send.to} (test)` });
  db().exec("PRAGMA busy_timeout = 10");
});

afterEach(() => {
  unlock();
  gateDeps.gate = saved.gate;
});

afterAll(() => {
  if (saved.inbox === undefined) delete process.env.LOG_INBOX_STATE;
  else process.env.LOG_INBOX_STATE = saved.inbox;
  if (saved.db !== undefined) process.env.LOG_DB = saved.db;
  try {
    rmSync(root, { recursive: true, force: true });
  } catch {}
});

describe("a queue run and a locked database", () => {
  test("a lock taken after line 3 is waited out, and every line goes out once", async () => {
    const path = madeUpQueue();
    let waits = 0;
    const code = await run(path, {
      onSleep: () => {
        if (sent.length === 3 && !locker && !waits) lock();
        if (locker && ++waits === 6) unlock();
      },
    });
    expect(code).toBe(0);
    expect(waits).toBe(6);
    expect(sent).toEqual([...everyLine, `${SECOND}: yo made a free tool`]);
    expect(loadQueue(path).items.map((i) => i.status)).toEqual(["sent", "sent"]);
  });

  test("a lock that outlasts the wait crashes the run, which says 3 lines went out, frees the chat and carries on at line 4", async () => {
    const path = madeUpQueue();
    let waits = 0;
    const code = await run(path, {
      onSleep: () => {
        if (sent.length === 3 && !locker && !waits) lock();
        if (locker && ++waits === 24) unlock();
      },
    });
    expect(code).not.toBe(0);
    expect(sent).toEqual(everyLine.slice(0, 3));
    expect(loadQueue(path).items[0]).toMatchObject({ status: "pending", sentLines: LINES.slice(0, 3), result: "crashed: database is locked" });
    expect(err.join("\n")).toContain("3 of its lines already went out");
    expect(claimsOn("twitter", "xQueue", FIRST)).toEqual([]);
    expect(await run(path)).toBe(0);
    expect(sent).toEqual([...everyLine, `${SECOND}: yo made a free tool`]);
  });

  test("a crash from before lines were saved on the item still carries on at the next line", async () => {
    const path = madeUpQueue();
    await run(path, { answer: () => { if (sent.length === 3) throw new Error("socket closed"); return null; } });
    const queue = loadQueue(path);
    delete queue.items[0]!.sentLines;
    saveQueue(path, queue);
    expect(await run(path)).toBe(0);
    expect(sent).toEqual([...everyLine, `${SECOND}: yo made a free tool`]);
  });

  test("a refusal from X after line 2 stops the run, and the next run carries on at line 3", async () => {
    const path = madeUpQueue();
    expect(await run(path, { answer: () => (sent.length === 2 ? { ok: false, code: "rateLimited", event: "throttled", detail: "status: 429" } : null) })).toBe(5);
    expect(loadQueue(path).items[0]).toMatchObject({ status: "pending", sentLines: LINES.slice(0, 2) });
    expect(sent).toHaveLength(2);
    expect(await run(path)).toBe(0);
    expect(sent).toEqual([...everyLine, `${SECOND}: yo made a free tool`]);
  });
});

describe("a chat that is taken", () => {
  const taken = { platform: "twitter", account: "xQueue", conversationId: FIRST };

  test("is put off while the rest of the queue goes out, then sent once it is free", async () => {
    const path = madeUpQueue();
    expect(claimChat(taken, process.ppid).ok).toBe(true);
    const code = await run(path, { onSleep: () => void (sent.length === 1 && releaseChat(taken, process.ppid)) });
    expect(code).toBe(0);
    expect(sent).toEqual([`${SECOND}: yo made a free tool`, ...everyLine]);
  });

  test("is held after four tries, never sent into, and the run still finishes", async () => {
    const path = madeUpQueue();
    expect(claimChat(taken, process.ppid).ok).toBe(true);
    expect(await run(path)).toBe(0);
    expect(sent).toEqual([`${SECOND}: yo made a free tool`]);
    expect(loadQueue(path).items.map((i) => i.status)).toEqual(["held", "sent"]);
  });

  test("a send lease left by a crash in this session is taken over at once", async () => {
    const path = madeUpQueue();
    claimChat(taken);
    db().prepare("UPDATE claims SET sendingOp = 'dead', sendingSince = ? WHERE conversationId = ?").run(new Date().toISOString(), FIRST);
    expect(await run(path)).toBe(0);
    expect(sent.slice(0, 5)).toEqual(everyLine);
  });
});

describe("someone already answered", () => {
  test("a one-line refusal holds the item instead of being dropped", async () => {
    const path = madeUpQueue();
    const refused = ">>> ALREADY ANSWERED in @fakeBird: the owner's message went out";
    gateDeps.gate = async (_context, send) => (send.to === "@fakeBird" && !send.followUp ? { ok: false, refused } : { ok: true, line: "voice gate: passed (test)" });
    expect(await run(path)).toBe(0);
    expect(sent).toEqual([`${SECOND}: yo made a free tool`]);
    expect(loadQueue(path).items[0]).toMatchObject({ status: "held", heldFor: ["ALREADY ANSWERED in @fakeBird: the owner's message went out"] });
  });

  test("a failed gate still lists only its reasons", () => {
    expect(gateReasons(">>> VOICE GATE FAILED for @a, nothing was sent:\n  - it reads like a template")).toEqual(["voice gate: it reads like a template"]);
    expect(gateReasons(">>> SAME AS ANOTHER SEND, nothing was sent\nrewrite it")).toEqual(["voice gate: SAME AS ANOTHER SEND, nothing was sent", "voice gate: rewrite it"]);
  });
});
