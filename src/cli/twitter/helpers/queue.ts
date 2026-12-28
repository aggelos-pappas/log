import { spawnSync } from "node:child_process";
import { namedLabel, whenFree } from "../../../inbox/store/index.ts";
import { providerOf } from "../../../extensions/voiceClone/index.ts";
import { voiceNoteDeps } from "../../voiceNote/index.ts";
import { closeSync, existsSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { TwitterSessionAnswer } from "../../../twitter/account/session/index.ts";
import { planSend } from "../../../twitter/post/send/index.ts";
import { dmInterruptedLines, dmSplit, localMedia, sendDmParts, splitLine } from "./send.ts";
import type { PartGuard } from "./send.ts";
import { guardSend, sentPartHashes, textHashOf } from "../../../inbox/claims/index.ts";
import type { SendGuard } from "../../../inbox/claims/index.ts";
import { waitCaughtUp } from "../../../inbox/catchUp/index.ts";
import { chatContextOf } from "../../../inbox/context/index.ts";
import { gateDeps } from "./voice.ts";
import { ownChangesSince, refreshOwnActivity } from "../../../twitter/ownActivity/index.ts";

export const ownActivityDeps = { refresh: refreshOwnActivity, changes: ownChangesSince };
import {
  addToQueue,
  approvalProblem,
  approveQueue,
  buildQueue,
  fingerprint,
  itemProblems,
  linesOf,
  loadQueue,
  MIN_GAP_FLOOR,
  seededRandom,
  editItem,
  keptPostLink,
  liveLock,
  logPathOf,
  pidAlive,
  planQueue,
  QUEUE_ACTIONS,
  toAPerson,
  queueLog,
  saveQueue,
  sendIncoming,
  takeIncoming,
  statusCounts,
  systemRandom,
  targetOfItem,
  targetsOf,
} from "../../../twitter/queue/plan/index.ts";
import type { EventKind, PlanEvent, Queue, QueueAction, QueueAddition, QueueItem } from "../../../twitter/queue/plan/index.ts";
import { accountOf, accountQueuePath, additionsOf, applyHandoff, DEFAULT_MIN_GAP, hasIncoming, loadAccountQueue, PICKED_UP_WITHIN_SECONDS, readyRun, resumeWaiting, tryHandoff, waitingItems } from "../../../twitter/queue/one/index.ts";
import type { GivenTarget, QueueChange, QueueHandoff } from "../../../twitter/queue/one/index.ts";
import { addQueueNudge, allAtOnce, otherQueues, queueExists, queueLabel, queueName, runOnAccount, sendAllIncoming, queueLogLine, releaseQueueLock, takeQueueLock, takeQueueNudge } from "../../../twitter/queue/store/index.ts";
import { keptWrites, orWhenBusy, runQueue } from "../../../twitter/queue/run/index.ts";
import { createInspector, formatTraceLine } from "../../../observability/trace/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError } from "../../runner/helpers/index.ts";
import type { Command, CommandContext, CommandInput, CommandResult, FlagSpec, PositionalSpec } from "../../runner/types.ts";
import { openTwitterAccount } from "./account.ts";
import { watermarkLine } from "../../../twitter/copy/watermark/index.ts";
import { activityOf, contextChangesSince, isXGroup, xChatWho } from "../../../twitter/dm/person/index.ts";
import type { TwitterNotification } from "../../../twitter/notification/feed/index.ts";
import { findTwitterAccount } from "../../../twitter/account/session/index.ts";

const QUEUE: PositionalSpec = { name: "queue", kind: "string", required: true, description: "The queue file (.json)" };

export const QUEUE_USAGE = [
  "Usage: log twitter queue send --account <accountName> --targets <targets.json|JSON|waiting> --by <who> [--action reply|quote|dm|voice] [--window <2h|90m>] [--minGap <s>] [--newPeopleOnly] [--force] [--live] [--json]",
  "       log twitter queue show --account <accountName> [--all] [--json]",
  "       log twitter queue change --account <accountName> --n <n> --by <who> --text \"<new words>\" [--window <30m>] [--followUp]",
  "       log twitter queue drop --account <accountName> --n <n> --by <who>",
  "An account has one queue and one run. send puts people in it: with a run going they join it, else --live starts one, which ends once everything is out. Someone still waiting gets the newer words, never both. What a stopped run left waiting goes out only with --targets waiting. Stop a run with jobCancel.",
  "The older words below work on a queue file by name, by hand only:",
  "       log twitter queue build --targets <targets.json> [--variations <a.json,b.json>] --out <queue.json> --account <accountName> [--action reply|quote|dm|voice] [--seed <n>]",
  "       log twitter queue read <queue.json> [--json]",
  "       log twitter queue check <queue.json> [--skipXChatCheck] [--json]",
  "       log twitter queue status <queue.json> [--json]",
  "       log twitter queue approve <queue.json> --by <who>",
  "       log twitter queue plan <queue.json> --window <5h|90m> [--limit <n>] [--start <time>] [--minGap <s>] [--like] [--likeChance <0-1>]",
  "       log twitter queue run <queue.json> [--alertChannel <uuid>] [--alertReplyTo <eventId>] [--alertMention <hex,hex>] [--force] [--keepOpen] [--live]",
  "       log twitter queue add <queue.json> --targets <targets.json> --by <who> [--action reply|quote|dm|voice] [--window <2h|90m>] [--minGap <s>]",
  "       log twitter queue nudge <queue.json> [--replies <n>]",
  "       log twitter queue edit <queue.json> --n <n> --text \"<new copy>\" --by <who> [--window <30m>] [--followUp]",
  "A queue of approved X replies, quotes or dms, sent one at a time at random moments in a window, on the direct-API engine (direct unless it has a proxy, rule 80). Targets come from treg research, never from X (rule 53).",
  "build pairs each target with one unique line from the variations, shuffled; a target that carries its own text (written for that person's post) keeps it. show and status read it; check runs every pending item through the house style and target checks and contacts nothing. approve records who approved it as it stands: a fingerprint of the account and every item's action, target and copy, and any edit afterwards voids it. plan draws every like and reply a time with the system random source, at least --minGap apart (with --like, each post may get a like before or after its reply). nudge tells a running run to send the next replies now. One account has one queue: add puts more in (dms, replies, quotes together), even while it runs, each fitted between what is planned at least minGap apart, and the run takes them in as it waits; run --keepOpen stays running for more, so all of an account's sending is one run through its one X session (rule 105). Right before each send the run reads that person's full context again (their dm thread and X Chat, and what they did on the account's posts from its notifications) and holds the item when anything happened since it was drafted: a message either way, a like, retweet, reply, quote, mention or follow (rule 109). edit puts new copy on a pending or held item (no queue file is ever edited by hand), plans a held one again inside --window, and approves the queue as it then stands; --followUp (or follow_up on a target) says the owner wants this one although they were already answered.",
  "run walks the plan as an XState machine (planned, waiting, liking, replying, retrying, finished, halted), every transition on the live log: without --live a dry run lists what it would send and when; --live sends, only when the owner asked (rule 8). Each answer is X's own event: any refusal (a 429, 226 looks automated, 344 daily limit, a soft block, the governor, a dead session) stops the run at once with X's answer and the time, the item stays pending, and nothing goes out on that account until the owner starts a run again (rule 94); with --alertChannel it tags the owner in buzz. A deleted post or replies off (385/433) is skipped. A chat another send holds is put off 5 to 10 min while the rest goes out, and held after 4 tries. Each dm line is saved as it goes out, so a run that stopped part-way carries on at the next line. A dropped connection with no answer from X is tried again after 1 to 3 min, at most 3 drops in a row. It saves after every step, so running it again resumes. --force sends every event past the account's governor (its pause and caps), only when the owner asked (rule 86); X's answers still stop the run.",
].join("\n");

const flag = (name: string, kind: FlagSpec["kind"], description: string, extra: Partial<FlagSpec> = {}): FlagSpec => ({ name, kind, description, ...extra });

const ACCOUNT = flag("account", "string", "The TWITTER socialAccount that sends", { required: true });

export const QUEUE_INPUT: CommandInput = {
  forms: [
    {
      words: ["send"],
      effect: "write",
      summary: "Send dms, replies, quotes or voice notes from an account, to one person or many: they go into the account's one queue, a few minutes apart, and join the run already going or start it. The dry run shows who gets what and when, saving nothing",
      positionals: [],
      flags: [
        ACCOUNT,
        flag("targets", "string", "Who gets what: a JSON list, or a file with one, of {handle, user_id (a dm or voice) | tweet_url (a reply or quote), text, post_text, media, follow_up, action}. Each carries its own text; a line break is a new message. The word waiting instead sends what a stopped run left waiting", { required: true }),
        flag("by", "string", "Who approved these words", { required: true }),
        flag("action", "enum", "What each target is when it doesn't say (default: a reply for a tweet_url, a dm for a user_id)", { values: QUEUE_ACTIONS }),
        flag("window", "string", "How long to spread them over: 2h or 90m (default about 3 minutes per person)", { pattern: "^\\d+(?:\\.\\d+)?[hm]$", takes: "a span in hours or minutes, e.g. 2h or 90m" }),
        flag("minGap", "integer", "Seconds between any two sends, at least 30 (default 120)"),
        flag("newPeopleOnly", "boolean", "Read the account's X Chat inbox first and drop anyone already in a conversation (rule 87)"),
        flag("force", "boolean", "Go past the account's governor (its pause and caps) for every send, only when the owner asked (rule 86)"),
        flag("live", "boolean", "Send on X, only when the owner asked (rule 8)", { live: true }),
        JSON_FLAG,
      ],
    },
    {
      words: ["show"],
      effect: "read",
      summary: "Show an account's one queue: whether it is running, who is next and when, what is waiting or held and why, and what went out last",
      positionals: [],
      flags: [ACCOUNT, flag("all", "boolean", "Every item ever, not just the latest"), JSON_FLAG],
    },
    {
      words: ["change"],
      effect: "write",
      summary: "Put new words on one item still waiting or held in an account's queue, even while it runs",
      positionals: [],
      flags: [
        ACCOUNT,
        flag("n", "integer", "The item's number, from queue show", { required: true }),
        flag("by", "string", "Who approved the change", { required: true }),
        flag("text", "string", "The new words, gated with voice first", { required: true }),
        flag("window", "string", "For a held item, how soon to send it again (default 30m)", { pattern: "^\\d+(?:\\.\\d+)?[hm]$", takes: "a span in hours or minutes, e.g. 30m or 2h" }),
        flag("followUp", "boolean", "the owner asked for this follow-up, so the already-answered check lets it through; the voice gate still runs"),
      ],
    },
    {
      words: ["drop"],
      effect: "write",
      summary: "Take one item still waiting or held out of an account's queue, even while it runs: it is never sent",
      positionals: [],
      flags: [ACCOUNT, flag("n", "integer", "The item's number, from queue show", { required: true }), flag("by", "string", "Who dropped it", { required: true })],
    },
    {
      words: ["build"], cliOnly: true,
      effect: "write",
      summary: "Build a queue file pairing each target with one unique approved line, sending nothing",
      positionals: [],
      flags: [
        flag("targets", "string", "The targets, as JSON or a file's path: a list of {handle, tweet_url | post_url | user_id, post_text, text}; text is that target's own line", { required: true, json: true }),
        flag("variations", "list", "The copy files, comma-separated: each a list (or messages) of lines; not needed when every target carries its own text"),
        flag("out", "string", "The queue file to write (never overwritten)", { required: true }),
        flag("account", "string", "The TWITTER socialAccount that will send it", { required: true }),
        flag("action", "enum", "What each item sends (default reply)", { values: QUEUE_ACTIONS }),
        flag("seed", "integer", "The shuffle's seed (default 1)"),
      ],
    },
    { words: ["read"], cliOnly: true, summary: "Read one older queue by name: who, which post, what copy, and its approval", positionals: [QUEUE], flags: [JSON_FLAG] },
    { words: ["check"], cliOnly: true, summary: "Check every pending item's target and house style; for a dm queue, read the account's X Chat inbox and drop anyone already in a conversation", positionals: [QUEUE], flags: [flag("skipXChatCheck", "boolean", "Skip the X Chat prior-conversation drop, only when the owner asked (rule 87)"), JSON_FLAG] },
    { words: ["status"], cliOnly: true, summary: "Count a queue's items by status", positionals: [QUEUE], flags: [JSON_FLAG] },
    { words: ["approve"], cliOnly: true, effect: "write", summary: "Record who approved the queue as it stands now", positionals: [QUEUE], flags: [flag("by", "string", "Who approved it", { required: true })] },
    {
      words: ["plan"], cliOnly: true,
      effect: "write",
      summary: "Draw a random time for every like and reply inside a window, contacting nothing",
      positionals: [QUEUE],
      flags: [
        flag("window", "string", "How long to spread it over: 5h or 90m", { required: true, pattern: "^\\d+(?:\\.\\d+)?[hm]$", takes: "a span in hours or minutes, e.g. 5h or 90m" }),
        flag("limit", "integer", "Plan at most this many posts"),
        flag("start", "string", "When the window opens (an ISO time, default now)"),
        flag("minGap", "integer", "Seconds between any two events, at least 30 (default 120)"),
        flag("like", "boolean", "Randomly like posts too, each at its own random moment"),
        flag("likeChance", "number", "The chance a post gets a like, 0-1 (default 0.7)", { min: 0, max: 1 }),
      ],
    },
    {
      words: ["run"], cliOnly: true,
      effect: "write",
      summary: "Run a queue's plan as an XState machine; a dry run lists what it would send unless --live",
      positionals: [QUEUE],
      flags: [
        flag("alertChannel", "string", "A buzz channel to post the stop to"),
        flag("alertReplyTo", "string", "A buzz event id to thread them under"),
        flag("alertMention", "list", "Pubkeys (hex) the halt tags, comma-separated"),
        flag("force", "boolean", "Go past the account's governor (its pause and caps) for every send, only when the owner asked (rule 86)"),
        flag("keepOpen", "boolean", "Stay running once everything is sent, taking in what queue add puts in, until cancelled"),
        flag("live", "boolean", "Send on X, only when the owner asked (rule 8)", { live: true }),
        JSON_FLAG,
      ],
    },
    {
      words: ["add"], cliOnly: true,
      effect: "write",
      summary: "Add approved dms, replies or quotes to an account's queue, even while it runs: each is fitted between what is already planned, at least the queue's minGap apart, and sent through the same run and the account's one X session",
      positionals: [QUEUE],
      flags: [
        flag("targets", "string", "The targets, as JSON or a file's path: a list of {handle, tweet_url | post_url | user_id, post_text, text}, each with its own text", { required: true, json: true }),
        flag("action", "enum", "What each added item sends (default reply)", { values: QUEUE_ACTIONS }),
        flag("by", "string", "Who approved what is added (the queue is approved again as it then stands)", { required: true }),
        flag("window", "string", "How far ahead to fit them: 2h or 90m (default 2h)", { pattern: "^\\d+(?:\\.\\d+)?[hm]$", takes: "a span in hours or minutes, e.g. 2h or 90m" }),
        flag("minGap", "integer", "Seconds from any other planned send, at least 30 (default the queue's own)"),
      ],
    },
    { words: ["nudge"], cliOnly: true, effect: "write", summary: "Tell a running queue to send its next ones", positionals: [QUEUE], flags: [flag("replies", "integer", "How many replies to send now (default 1)")] },
    {
      words: ["edit"], cliOnly: true,
      effect: "write",
      summary: "Put new copy on a held or pending item (redrafted from their full context), plan a held one and approve the queue as it stands",
      positionals: [QUEUE],
      flags: [
        flag("n", "integer", "The item's number", { required: true }),
        flag("text", "string", "The new copy, gated with voice first", { required: true }),
        flag("by", "string", "Who approved the new copy", { required: true }),
        flag("window", "string", "For a held item, how soon to send it again: 30m or 2h (default 30m)", { pattern: "^\\d+(?:\\.\\d+)?[hm]$", takes: "a span in hours or minutes, e.g. 30m or 2h" }),
        flag("followUp", "boolean", "the owner asked for this follow-up, so the already-answered check lets it through; the voice gate still runs"),
      ],
    },
  ],
};

const fail = (message: string): CommandResult => ({ code: 1, stderr: `log twitter queue: ${message}\n${QUEUE_USAGE}` });

export function wholeFlag(flags: Record<string, unknown>, name: string, fallback: number): number {
  const value = flags[name];
  if (value === undefined) return fallback;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(n)) throw new Error(`--${name} is a whole number`);
  return n;
}

function readJson(path: string): unknown {
  if (!existsSync(path)) throw Object.assign(new Error(`no file at ${path}`), { code: "queueInvalid" });
  return JSON.parse(readFileSync(path, "utf8"));
}

const isInline = (said: string): boolean => /^\s*[[{]/.test(said);

function targetsGiven(said: string): unknown {
  if (!isInline(said)) return readJson(said);
  try {
    return JSON.parse(said);
  } catch (error) {
    throw Object.assign(new Error(`the targets given aren't valid JSON: ${error instanceof Error ? error.message : String(error)}`), { code: "queueInvalid" });
  }
}

function load(path: string): Queue {
  try {
    return loadQueue(path);
  } catch (error) {
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), { code: "queueInvalid" });
  }
}

function showQueue(queue: Queue): string {
  const partial = (it: QueueItem) => {
    if (it.status === "sent") return [];
    const { lines, out } = linesOut(queue, it);
    return out ? [`       (${out} of ${lines.length} lines already went out${out < lines.length ? `; a run carries on at line ${out + 1}` : ""})`] : [];
  };
  const rows = queue.items.flatMap((it) => [...[`${String(it.n).padStart(4)} ${it.status.padEnd(8)} @${(it.handle ?? "?").padEnd(20)} ${targetOfItem(it) ?? "-"}`, `       ${it.text}`], ...partial(it)]);
  const approval = queue.approval ? `${queue.approval.by} at ${queue.approval.at}${queue.approval.fingerprint === fingerprint(queue) ? "" : " (VOID: the queue changed after it)"}` : "none";
  const plan = queue.randomRun ? `, planned ${queue.randomRun.events.length} events across ${queue.randomRun.window}` : "";
  return [...rows, "", `account @${queue.account} | approval: ${approval}${plan}`].join("\n");
}

function takeNudge(path: string): number {
  return takeQueueNudge(path);
}

function buzz(args: { channel?: string; replyTo?: string; mentions: string[] }, content: string, mention: boolean): string {
  if (!args.channel) return "";
  const cmd = ["messages", "send", "--channel", args.channel, "--content", content];
  if (args.replyTo) cmd.push("--reply-to", args.replyTo);
  if (mention) for (const m of args.mentions) cmd.push("--mention", m);
  const sent = spawnSync("buzz", cmd, { encoding: "utf8", timeout: 60_000, windowsHide: true });
  return sent.status === 0 ? "buzz alert sent" : `buzz alert FAILED: ${(sent.stderr || sent.stdout || String(sent.error ?? "")).slice(-160)}`;
}

function dryRunLines(queue: Queue): string[] {
  const byN = new Map(queue.items.map((it) => [it.n, it]));
  const events = (queue.randomRun?.events ?? []).filter((e) => !e.done && !e.skipped);
  return events.map((e) => {
    const it = byN.get(e.n);
    const what = e.kind === "like" ? `like ${it?.tweetUrl}` : `${it?.action} ${targetOfItem(it ?? ({} as QueueItem))}: "${it?.text}"`;
    return `  ${e.at}  #${e.n} @${it?.handle ?? "?"}  ${what}`;
  });
}

function specFor(item: QueueItem, kind: EventKind, approvedBy: string, style: string | null | undefined, media?: string[]) {
  if (kind === "like") return planSend({ action: "like", tweetUrl: item.tweetUrl, approvedBy, live: true });
  return planSend({ action: (item.action === "voice" ? "dm" : item.action) as Exclude<QueueAction, "voice">, tweetUrl: item.tweetUrl, userId: item.userId, text: item.text, media, approvedBy, style, live: true });
}

export function gateReasons(refused: string): string[] {
  const [head = "", ...rest] = refused.split("\n").map((l) => l.trim()).filter(Boolean);
  const reasons = head.startsWith(">>> VOICE GATE FAILED") && rest.length ? rest : [head.replace(/^>>>\s*/, ""), ...rest];
  return reasons.map((l) => (head.startsWith(">>> ALREADY ANSWERED") ? l : `voice gate: ${l.replace(/^-\s*/, "")}`));
}

export function linesOut(queue: Queue, item: QueueItem): { lines: string[]; out: number; begun: boolean } {
  if (item.action !== "dm" || !item.userId || !item.text?.trim()) return { lines: [], out: 0, begun: false };
  const lines = dmSplit(item.text.trim(), item.userId, false).parts;
  const recorded = sentPartHashes("twitter", queue.account, item.draftedAt ?? queue.created, undefined, item.userId);
  const kept = new Set((item.sentLines ?? []).map(textHashOf));
  const upTo = (has: (hash: string) => boolean) => {
    const missing = lines.findIndex((line) => !has(textHashOf(line)));
    return missing < 0 ? lines.length : missing;
  };
  const begun = upTo((hash) => recorded.has(hash));
  if (!kept.size && begun === lines.length) return { lines, out: 0, begun: false };
  return { lines, out: upTo((hash) => recorded.has(hash) || kept.has(hash)), begun: begun > 0 };
}

interface OneRun {
  queue: () => Queue;
  begin: (queue: Queue) => void;
}

async function runCommand(context: CommandContext, path: string, flags: Record<string, unknown>, one?: OneRun): Promise<CommandResult> {
  let queue = one ? one.queue() : load(path);
  const refused = one ? null : approvalProblem(queue);
  if (refused) return refuse("twitter queue run", "queueNotApproved", refused);
  if (!one && !queue.randomRun) return refuse("twitter queue run", "queueNoPlan", `${path} has no plan`);
  if (flags["live"] !== true) {
    const lines = dryRunLines(queue);
    if (flags["json"]) return { code: 0, stdout: JSON.stringify({ dryRun: true, account: queue.account, approvedBy: queue.approval!.by, events: queue.randomRun!.events.filter((e) => !e.done && !e.skipped) }, null, 2) };
    return { code: 0, stdout: [`log twitter queue run: dry run: @${queue.account}, approved by ${queue.approval!.by}, ${lines.length} events would fire:`, ...lines, "X was not contacted. --live sends them at these times (rule 8)."].join("\n") };
  }
  const opened = await openTwitterAccount(context, "twitter queue run", queue.account);
  if (!opened.ok) return opened.result;
  const sleep = context.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const going = await whenFree(() => runOnAccount(queue.account, pidAlive), sleep);
  if (going && going.name !== queueName(path)) return refuse("twitter queue run", "queueBusy", `a run (pid ${going.pid}, queue ${queueLabel(going.name)}) is already going on @${queue.account}: one account has one run`);
  const taken = await whenFree(() => takeQueueLock(path, process.pid, pidAlive), sleep);
  if (!taken.ok) return refuse("twitter queue run", "queueBusy", `a run (pid ${taken.holder}) is already going on this queue`);
  if (one) {
    try {
      await whenFree(() => allAtOnce(() => {
        queue = one.queue();
        one.begin(queue);
        saveQueue(path, queue);
      }), sleep);
    } catch (error) {
      await whenFree(() => releaseQueueLock(path, process.pid), sleep);
      throw error;
    }
  }
  const alertArgs = { channel: typeof flags["alertChannel"] === "string" ? (flags["alertChannel"] as string) : undefined, replyTo: typeof flags["alertReplyTo"] === "string" ? (flags["alertReplyTo"] as string) : undefined, mentions: Array.isArray(flags["alertMention"]) ? (flags["alertMention"] as string[]) : [] };
  const nowMs = () => (context.now?.() ?? new Date()).getTime();
  const writes = keptWrites();
  const log = (line: string) => {
    const at = new Date(nowMs());
    context.err(queueLogLine(line, at));
    writes.write(() => void queueLog(path, line, at));
  };
  const save = () => writes.write(() => saveQueue(path, queue));
  const approvedBy = queue.approval!.by;
  const keepLine = (item: QueueItem, lines: readonly string[], n: number) => {
    item.sentLines = lines.slice(0, n + 1);
    save();
  };
  const giveBack = async (guard: Extract<SendGuard, { ok: true }>, error: unknown) => {
    try {
      await whenFree(() => guard.done("failed", error instanceof Error ? error.message : String(error)), sleep);
    } catch (stuck) {
      log(`the claim on this chat couldn't be given back (${stuck instanceof Error ? stuck.message : String(stuck)}); the next send from this session takes it over`);
    }
  };
  const contextChanged = async (item: QueueItem): Promise<string[]> => {
    const since = item.draftedAt ?? queue.created;
    if (!item.handle && !item.userId) return ["no handle or user id, so their context could not be read before sending"];
    if (item.action !== "voice" && item.text?.trim()) {
      const plan = specFor(item, item.action as EventKind, approvedBy, opened.account.copyStyle);
      if (!plan.ok) {
        log(`#${item.n} @${item.handle ?? "?"}: held, ${plan.problem.code}: ${plan.problem.detail}`);
        return [`${plan.problem.code}: ${plan.problem.detail}`];
      }
    }
    const caught = await waitCaughtUp("twitter", queue.account);
    if (!caught.ok) {
      log(`#${item.n}: ${caught.refused}`);
      return [caught.refused];
    }
    const who = xChatWho(item.userId, item.handle);
    const group = isXGroup(item.userId);
    const held = chatContextOf("twitter", queue.account, who, since);
    const activity = activityOf(held.activity as unknown as TwitterNotification[], who, since);
    const before = linesOut(queue, item);
    const ownTexts = [...queue.items.map((queued) => queued.text), ...(before.out ? before.lines : [])].filter((text) => text.trim());
    const sentParts = sentPartHashes("twitter", queue.account, since);
    const own = await ownActivityDeps.refresh(queue.account, opened.engine, nowMs());
    if (!own.ok) {
      log(`#${item.n}: couldn't read what the owner did by hand on X (${own.refused}), so it's held rather than sent blind`);
      return [`couldn't check what the owner did by hand on X: ${own.refused}`];
    }
    const changed = [...contextChangesSince(held.messages, activity, since, ownTexts, (text) => sentParts.has(textHashOf(text))), ...ownActivityDeps.changes(queue.account, who, since)];
    if ((item.sentLines?.length ?? 0) > before.out) changed.push(`${item.sentLines!.length} of its lines already went out, but this copy now splits into other lines: redraft what is left`);
    if (!changed.length && before.begun) log(`#${item.n} @${item.handle ?? "?"}: ${before.out} of its ${before.lines.length} lines already went out, and this copy passed the voice gate before the first, so it carries on at line ${before.out + 1}`);
    else if (!changed.length && item.text?.trim()) {
      const publicReply = (item.action ?? "reply") === "reply" || item.action === "quote";
      const text = before.out ? before.lines.slice(before.out).join("\n") : item.text;
      const voiced = await gateDeps.gate(context, { platform: "twitter", account: queue.account, to: group ? String(item.userId) : item.handle ? `@${item.handle.replace(/^@/, "")}` : namedLabel("twitter", queue.account, String(item.userId ?? ""), String(item.userId ?? "")), text, ...who, ...(publicReply || item.followUp || before.out ? { followUp: true } : {}), ...(item.postText?.trim() ? { said: item.postText } : {}), ...(item.action === "voice" ? { spoken: true } : {}), ...(publicReply ? { publicReply: true } : {}) });
      if (!voiced.ok) {
        log(`#${item.n} @${item.handle ?? "?"}: ${voiced.refused}`);
        return gateReasons(voiced.refused);
      }
      log(`#${item.n} @${item.handle ?? "?"}: ${voiced.line}`);
    }
    log(`#${item.n} @${item.handle ?? "?"}: context read from the .db right before sending (their messages both ways, what they did on the account's posts and what the owner did with them by hand since the draft at ${since}, the account caught up): ${changed.length ? `${changed.length} new` : "nothing new"}`);
    return changed;
  };
  try {
    const result = await runQueue(
      queue,
      {
        send: async (item, kind): Promise<TwitterSessionAnswer> => {
          await writes.settle(sleep);
          let media: string[] | undefined;
          try {
            media = kind === "like" ? undefined : await localMedia(item.media);
          } catch (error) {
            return { ok: false, code: "mediaInvalid", detail: error instanceof Error ? error.message : String(error) };
          }
          if (kind !== "like" && item.action === "voice") {
            if (!item.userId || !item.text?.trim()) return { ok: false, code: "targetMissing", detail: "a voice item needs the person's user id and the words to say" };
            const caught = await waitCaughtUp("twitter", opened.account.accountName);
            if (!caught.ok) return { ok: false, code: "accountBehind", detail: caught.refused };
            const secrets = await context.accounts.loginSecrets(opened.account.id).catch(() => null);
            const chatPin = secrets?.messengerPin ? String(secrets.messengerPin) : "";
            if (!chatPin) return { ok: false, code: "xchatPinMissing", detail: `${opened.account.accountName} has no X Chat PIN saved, so X Chat can't be opened to send a voice note` };
            const chosen = providerOf(undefined);
            if (!chosen.ok) return { ok: false, code: "voiceProviderInvalid", detail: String((chosen as { detail?: string }).detail ?? "no voice provider") };
            const rendered = await voiceNoteDeps.render(chosen.provider, "twitter", item.text);
            if (!rendered.ok) return { ok: false, code: rendered.code, detail: rendered.detail };
            log(`#${item.n} @${item.handle ?? "?"}: voice note made in the owner's cloned voice, ${rendered.note.seconds} s`);
            const guard = await whenFree(() => guardSend({ platform: "twitter", account: opened.account.accountName, conversationId: item.userId! }), sleep);
            if (!guard.ok) return { ok: false, code: "chatClaimedElsewhere", detail: guard.refused };
            const words = `voice note: ${item.text}`;
            let answer: TwitterSessionAnswer;
            try {
              if ((await whenFree(() => guard.part(0, words), sleep)) !== "go") {
                await whenFree(() => guard.done("failed", "the claim on this chat was lost before the voice note went out"), sleep);
                return { ok: false, code: "chatClaimLost", detail: "the claim on this chat was lost before the voice note went out, so nothing was sent" };
              }
              answer = (await opened.engine({ action: "xchatVoice", userId: item.userId, path: rendered.note.path, seconds: rendered.note.seconds, live: true, approvedBy, chatPin, ...(flags["force"] === true ? { force: true } : {}) } as never)).answer;
            } catch (error) {
              await giveBack(guard, error);
              throw error;
            }
            if (answer.ok && answer.event === "sent") await whenFree(() => guard.partSent(0, words, answer.messageId ? String(answer.messageId) : null), sleep);
            await whenFree(() => guard.done(answer.ok && answer.event === "sent" ? "sent" : "failed", answer.ok ? "voice note" : String(answer.code ?? "")), sleep);
            return answer;
          }
          const plan = specFor(item, kind, approvedBy, opened.account.copyStyle, media);
          if (!plan.ok) return { ok: false, code: plan.problem.code, detail: plan.problem.detail };
          if (plan.watermark) log(`#${item.n} @${item.handle ?? "?"}: ${watermarkLine(plan.watermark)}`);
          const spec = flags["force"] === true ? { ...plan.spec, force: true } : plan.spec;
          if (kind === "like" || item.action !== "dm" || !plan.spec.text || !item.userId) return (await opened.engine(spec)).answer;
          const dmPin = String((await context.accounts.loginSecrets(opened.account.id).catch(() => null))?.messengerPin ?? "");
          if (isXGroup(item.userId) && !dmPin) return { ok: false, code: "xchatPinMissing", detail: `${opened.account.accountName} has no X Chat PIN saved, so the X Chat group ${item.userId} can't be opened to send` };
          const dmSpec = dmPin ? { ...spec, chatPin: dmPin } : spec;
          const split = dmSplit(plan.spec.text, item.userId, false);
          if (split.parts.length > 1) log(`#${item.n} dm ${splitLine(split)}`);
          const caught = await waitCaughtUp("twitter", opened.account.accountName);
          if (!caught.ok) return { ok: false, code: "accountBehind", detail: caught.refused };
          const chat = item.userId;
          const from = linesOut(queue, item).out;
          if (from) item.sentLines = split.parts.slice(0, from);
          if (from >= split.parts.length) return { ok: true, event: "sent", conversationId: chat, detail: "every line had already gone out, so nothing was sent again" };
          const guard = await whenFree(() => guardSend({ platform: "twitter", account: opened.account.accountName, conversationId: chat }), sleep);
          if (!guard.ok) return { ok: false, code: "chatClaimedElsewhere", detail: guard.refused };
          if (from) log(`#${item.n} @${item.handle ?? "?"}: carrying on at line ${from + 1} of ${split.parts.length}, the ones before it already went out`);
          const kept: PartGuard = {
            part: (n, text) => {
              const step = guard.part(n, text);
              if (step === "alreadySent") keepLine(item, split.parts, n);
              return step;
            },
            partSent: (n, text, messageId) => {
              keepLine(item, split.parts, n);
              guard.partSent(n, text, messageId);
            },
            heard: guard.heard,
          };
          let parts: Awaited<ReturnType<typeof sendDmParts>>;
          try {
            parts = await sendDmParts(context, opened.engine, dmSpec, split, { account: opened.account.accountName, userId: chat }, kept, from);
          } catch (error) {
            await giveBack(guard, error);
            throw error;
          }
          const { answers, last, interrupted } = parts;
          const done = answers.filter((a) => a.ok && a.event === "sent").length;
          await whenFree(() => guard.done(interrupted.length ? "interrupted" : done === split.parts.length ? "sent" : "failed", `${done} of ${split.parts.length}${parts.lost ? ", then the claim on this chat was lost, so the rest was held" : ""}`), sleep);
          if (parts.lost) return { ok: false, code: "chatClaimLost", detail: done ? `the claim on this chat was lost after ${done} of ${split.parts.length} lines, so the rest wasn't sent` : "the claim on this chat was lost before anything was sent, so nothing went out" };
          if (interrupted.length) {
            for (const line of dmInterruptedLines(opened.account.accountName, split, done, interrupted)) log(`#${item.n} @${item.handle ?? "?"}: ${line}`);
            return { ...answers[done - 1], detail: `${done} of ${split.parts.length} parts sent, then they wrote while it was going out ("${interrupted[0].text}"), so the rest was held; what was sent stays sent, never resent` };
          }
          if (done === split.parts.length) return last?.answer.ok && last.answer.event === "sent" ? last.answer : answers[done - 1]!;
          return last!.answer;
        },
        nowMs,
        sleep: async (ms) => {
          writes.retry();
          await sleep(ms);
        },
        cancelled: context.cancelled,
        rng: systemRandom,
        log,
        alert: (message, mention) => {
          if (mention) {
            log("!".repeat(60));
            log(`STOPPED: ${message}`);
            log("!".repeat(60));
          } else log(message);
          const said = buzz(alertArgs, `x reply queue${mention ? " stopped" : ""}: ${message}`, mention);
          if (said) log(said);
        },
        takeNudge: () => orWhenBusy(() => takeNudge(path), 0),
        takeAdded: () => {
          const additions = orWhenBusy(() => takeIncoming<QueueHandoff>(path), []);
          const events = additions.flatMap((addition) => takeHandoff(queue, addition, new Date(nowMs()), log));
          if (additions.length) save();
          return events;
        },
        keepOpen: flags["keepOpen"] === true,
        contextChanged: (item) => whenFree(() => contextChanged(item), sleep),
        save,
      },
      createInspector((line) => context.err(formatTraceLine(line))),
    );
    const counts = statusCounts(queue);
    if (flags["json"]) return { code: result.state === "finished" ? 0 : 5, stdout: JSON.stringify({ ...result, counts, log: logPathOf(path) }, null, 2) };
    return { code: result.state === "finished" ? 0 : 5, stdout: `log twitter queue run: ${result.state}${result.reason ? `: ${result.reason}` : ""}. ${result.sent} replies sent, ${result.skipped} skipped. ${JSON.stringify(counts)} (log: ${logPathOf(path)})` };
  } finally {
    await writes.settle(sleep).catch((error) => context.err(`log twitter queue run: ${writes.held()} of its last saves didn't reach log.db: ${error instanceof Error ? error.message : String(error)}`));
    await whenFree(() => releaseQueueLock(path, process.pid), sleep);
  }
}

function takeHandoff(queue: Queue, handoff: QueueHandoff, now: Date, log: (line: string) => void): PlanEvent[] {
  const tried = tryHandoff(queue, handoff, seededRandom(1), now);
  if (!tried.refused) return applyHandoff(queue, handoff, systemRandom, now);
  log(`couldn't take in what ${handoff.approvedBy} handed over, nothing of it is sent: ${tried.refused}`);
  return [];
}

const invalid = (said: string) => refuse("twitter queue", "queueInvalid", said);

const eventLines = (queue: Queue, events: readonly PlanEvent[]): string[] => {
  const byN = new Map(queue.items.map((it) => [it.n, it]));
  return [...events].sort((a, b) => a.at.localeCompare(b.at)).flatMap((e) => {
    const it = byN.get(e.n)!;
    return [`  ${e.at}  #${e.n} ${it.action} @${it.handle ?? "?"}  ${targetOfItem(it)}`, ...it.text.split("\n").map((l) => `      ${l}`)];
  });
};

async function newPeople(context: CommandContext, account: string, targets: GivenTarget[]): Promise<{ targets: GivenTarget[]; dropped: GivenTarget[] } | { refused: CommandResult }> {
  const opened = await openTwitterAccount(context, "twitter queue send", account);
  if (!opened.ok) return { refused: opened.result };
  const run = await opened.engine({ action: "xchatContacts" });
  if (!run.answer.ok) return { refused: refuse("twitter queue send", "xChatCheckFailed", run.answer.detail ?? run.answer.code ?? "the X Chat inbox read failed") };
  const contacts = new Set(run.answer.contacts ?? []);
  const known = (t: GivenTarget) => t.userId !== undefined && contacts.has(String(t.userId));
  return { targets: targets.filter((t) => !known(t)), dropped: targets.filter(known) };
}

async function sendOne(context: CommandContext, flags: Record<string, unknown>): Promise<CommandResult> {
  const nowOf = () => context.now?.() ?? new Date();
  const sleep = context.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = nowOf();
  const by = String(flags["by"]);
  const resume = String(flags["targets"]).trim() === "waiting";
  const window = typeof flags["window"] === "string" ? flags["window"] : undefined;
  const minGap = wholeFlag(flags, "minGap", DEFAULT_MIN_GAP);
  if (minGap < MIN_GAP_FLOOR) return invalid(`--minGap must be at least ${MIN_GAP_FLOOR} s`);
  const found = await findTwitterAccount(context.accounts, accountOf(String(flags["account"])));
  const account = found.accountName;
  const path = accountQueuePath(account);
  let dropped: GivenTarget[] = [];
  let additions: QueueAddition[] = [];
  if (!resume) {
    let targets: GivenTarget[];
    try {
      targets = targetsOf(targetsGiven(String(flags["targets"]))) as GivenTarget[];
      if (flags["newPeopleOnly"] === true && targets.some((t) => t.userId !== undefined)) {
        const checked = await newPeople(context, account, targets);
        if ("refused" in checked) return checked.refused;
        ({ targets, dropped } = checked);
        if (!targets.length) return { code: 0, stdout: `log twitter queue send: all ${dropped.length} are already in an X Chat conversation with @${account}, so nothing was sent.` };
      }
      additions = additionsOf(targets, { action: flags["action"] as QueueAction | undefined, approvedBy: by, window, minGap, now });
    } catch (error) {
      return invalid(error instanceof Error ? error.message : String(error));
    }
  }
  const running = liveLock(path);
  const trial = structuredClone(loadAccountQueue(account, now));
  if (!running) readyRun(trial, minGap, now);
  const leftover = waitingItems(trial).filter((i) => !trial.randomRun?.events.some((e) => e.n === i.n && !e.done && !e.skipped)).length;
  let draft = trial;
  const events: PlanEvent[] = [];
  for (const addition of additions) {
    const tried = tryHandoff(draft, addition, systemRandom, now);
    if (tried.refused) return invalid(tried.refused);
    draft = tried.queue;
    events.push(...tried.events);
  }
  if (resume && !running) events.push(...resumeWaiting(draft, by, window, systemRandom, now));
  const mine = new Set(events.map((e) => e.n));
  const problems = itemProblems({ ...draft, items: draft.items.filter((i) => mine.has(i.n)) }, found.copyStyle);
  const asked = additions.reduce((sum, a) => sum + a.targets.length, 0);
  const notes = [
    ...dropped.map((t) => `  left out @${t.handle ?? t.userId}: already in an X Chat conversation`),
    ...(asked && events.length < asked ? [`  ${asked - events.length} of them already got, or are already waiting for, exactly these words, so they aren't sent again`] : []),
    ...(leftover && !resume ? [`  ${leftover} left waiting by a stopped run stay where they are: queue send --targets waiting sends them`] : []),
  ];
  if (problems.length) return { code: 1, error: "queueInvalid", stdout: [`log twitter queue send: nothing was sent, ${problems.length} of ${mine.size} need new words first:`, ...problems.map((p) => `  @${draft.items.find((i) => i.n === p.n)?.handle ?? "?"}: ${p.detail}`)].join("\n") };
  if (!events.length) return { code: 0, stdout: [`log twitter queue send: nothing new to send on @${account}.`, ...notes].join("\n") };
  if (flags["live"] !== true) {
    if (flags["json"]) return { code: 0, stdout: JSON.stringify({ dryRun: true, account, running, events, items: draft.items.filter((i) => mine.has(i.n)) }, null, 2) };
    return { code: 0, stdout: [`log twitter queue send: a dry run for @${account}, ${events.length} would go out${running ? ", joining the run already going" : ""}:`, ...eventLines(draft, events), ...notes, "Nothing was saved and X was not contacted. --live sends them (rule 8)."].join("\n") };
  }
  if (!running) {
    const opened = await openTwitterAccount(context, "twitter queue send", account);
    if (!opened.ok) return opened.result;
  }
  await whenFree(() => sendAllIncoming(path, additions), sleep);
  let first = true;
  let last: CommandResult | null = null;
  try {
    while (first || hasIncoming(account)) {
    if (liveLock(path)) return last ?? (await handedOver(context, account, additions.length ? events.length : 0, notes));
    const resuming = first && resume;
    first = false;
    last = await runCommand(context, path, flags, {
      queue: () => loadAccountQueue(account, now),
      begin: (queue) => {
        readyRun(queue, minGap, nowOf());
        for (const handoff of takeIncoming<QueueHandoff>(path)) takeHandoff(queue, handoff, nowOf(), (line) => context.err(queueLog(path, line, nowOf())));
        if (resuming) resumeWaiting(queue, by, window, systemRandom, nowOf());
        queue.approval ??= approveQueue(queue, by, nowOf()).approval;
      },
    });
    if (last.code !== 0) break;
    }
    return notes.length && flags["json"] !== true ? { ...last!, stdout: [last!.stdout, ...notes].join("\n") } : last!;
  } finally {
    if (last?.code !== 0) await whenFree(() => allAtOnce(() => parkIncoming(context, account, path, nowOf())), sleep);
  }
}

function parkIncoming(context: CommandContext, account: string, path: string, now: Date): void {
  if (liveLock(path) || !hasIncoming(account)) return;
  const queue = loadAccountQueue(account, now);
  readyRun(queue, queue.randomRun?.minGap ?? DEFAULT_MIN_GAP, now);
  for (const handoff of takeIncoming<QueueHandoff>(path)) takeHandoff(queue, handoff, now, (line) => context.err(queueLog(path, line, now)));
  readyRun(queue, queue.randomRun!.minGap, now);
  saveQueue(path, queue);
}

async function handedOver(context: CommandContext, account: string, count: number, notes: string[]): Promise<CommandResult> {
  const sleep = context.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  if (!count) return refuse("twitter queue send", "queueBusy", `a run is already going on @${account}, so there is nothing to resume: queue show says what is next`);
  for (let waited = 0; waited < PICKED_UP_WITHIN_SECONDS && hasIncoming(account); waited++) await sleep(1000);
  const taken = !hasIncoming(account);
  return { code: 0, stdout: [`log twitter queue send: ${count} handed to the run already going on @${account}${taken ? ", which took them in" : ". It is in the middle of a send and takes them in right after"}: queue show says when each goes out.`, ...notes].join("\n") };
}

function showOne(context: CommandContext, flags: Record<string, unknown>): CommandResult {
  const account = accountOf(String(flags["account"]));
  const path = accountQueuePath(account);
  const now = context.now?.() ?? new Date();
  const queue = loadAccountQueue(account, now);
  const running = liveLock(path);
  const next = (queue.randomRun?.events ?? []).filter((e) => !e.done && !e.skipped).sort((a, b) => a.at.localeCompare(b.at));
  const planned = new Set(next.map((e) => e.n));
  const left = running ? [] : waitingItems(queue);
  const unplanned = waitingItems(queue).filter((i) => !planned.has(i.n));
  const older = otherQueues(path, account).filter((q) => q.waiting);
  const olderWaiting = older.reduce((sum, q) => sum + q.waiting, 0);
  if (flags["json"]) return { code: 0, stdout: JSON.stringify({ account: queue.account, running, counts: statusCounts(queue), next: running ? next : [], left: left.map((i) => i.n), older, items: flags["all"] ? queue.items : queue.items.filter((i) => i.status !== "sent").slice(-50) }, null, 2) };
  const row = (i: QueueItem, tail = "") => [`  #${i.n} ${i.status} ${i.action} @${i.handle ?? "?"}${tail}`, ...i.text.split("\n").map((l) => `      ${l}`)];
  const held = queue.items.filter((i) => i.status === "held");
  const sent = queue.items.filter((i) => i.status === "sent").sort((a, b) => (a.attemptedAt ?? "").localeCompare(b.attemptedAt ?? "")).slice(-10);
  const lines = [
    `@${queue.account}'s queue: ${running ? "running" : "not running"}. ${JSON.stringify(statusCounts(queue))}`,
    ...(running && next.length ? ["Next:", ...eventLines(queue, next)] : []),
    ...(running && unplanned.length ? [`${unplanned.length} more waiting from before, not planned.`] : []),
    ...(left.length ? [`Left waiting, sent only with queue send --targets waiting:`, ...left.flatMap((i) => row(i))] : []),
    ...(held.length ? ["Held, not sent. Send that person new words and they replace these:", ...held.flatMap((i) => row(i, `: ${(i.heldFor ?? []).join(" | ") || (i.result ?? "")}`))] : []),
    ...(flags["all"] ? ["Everything:", ...queue.items.flatMap((i) => row(i))] : sent.length ? ["Sent last:", ...sent.map((i) => `  #${i.n} ${i.action} @${i.handle ?? "?"} ${i.attemptedAt ?? ""}`)] : []),
    ...(olderWaiting ? [`${older.length} older queues still name ${olderWaiting} people. Nothing sends those by itself.`] : []),
  ];
  return { code: 0, stdout: lines.join("\n") };
}

async function changeOne(context: CommandContext, flags: Record<string, unknown>, drop: boolean): Promise<CommandResult> {
  const now = context.now?.() ?? new Date();
  const account = accountOf(String(flags["account"]));
  const path = accountQueuePath(account);
  const n = wholeFlag(flags, "n", 0);
  const text = String(flags["text"] ?? "").trim();
  const handoff: QueueChange = { change: { n, ...(drop ? { drop: true as const } : { text }), ...(flags["followUp"] === true ? { followUp: true } : {}) }, approvedBy: String(flags["by"]), window: typeof flags["window"] === "string" ? flags["window"] : "30m", at: now.toISOString() };
  const queue = loadAccountQueue(account, now);
  const tried = tryHandoff(queue, handoff, systemRandom, now);
  if (tried.refused) return invalid(tried.refused);
  const item = tried.queue.items.find((i) => i.n === n)!;
  const what = drop ? `#${n} @${item.handle ?? "?"} is taken out` : `#${n} @${item.handle ?? "?"} now reads:\n${item.text.split("\n").map((l) => `  ${l}`).join("\n")}\n`;
  if (!liveLock(path)) {
    saveQueue(path, tried.queue);
    return { code: 0, stdout: `log twitter queue ${drop ? "drop" : "change"}: ${what}${drop ? "." : "No run is going: queue send --targets waiting --live sends it."}` };
  }
  sendIncoming(path, handoff);
  return { code: 0, stdout: `log twitter queue ${drop ? "drop" : "change"}: ${what}${drop ? ", as soon as the run looks, within seconds unless it is sending it right now." : "The run takes it in within seconds, unless it is sending it right now."}` };
}

export const queueCommand: Command = {
  usage: QUEUE_USAGE,
  platform: "twitter",
  name: "queue",
  longRunning: true,
  effect: "write",
  input: QUEUE_INPUT,
  summary: "Send X dms, replies, quotes and voice notes through the account's one queue, at random moments, on the direct-API engine",
  args: "send|show|change|drop --account <a> …",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(QUEUE_INPUT));
    if (!parsed.ok) return fail(parsed.error);
    const [word, path, ...extra] = parsed.positionals;
    const form = QUEUE_INPUT.forms.find((f) => f.words[0] === word);
    if (!form) return fail("give send, show, change or drop");
    const allowed = new Set(form.flags.map((f) => f.name));
    const stray = Object.keys(parsed.flags).filter((name) => !allowed.has(name));
    if (stray.length) return fail(`${word} doesn't take --${stray.join(", --")}`);
    if (word === "send" || word === "show" || word === "change" || word === "drop") {
      if (path !== undefined) return fail(`${word} takes only flags: an account has one queue, so there is no queue to name`);
      try {
        if (word === "send") return await sendOne(context, parsed.values);
        return word === "show" ? showOne(context, parsed.values) : await changeOne(context, parsed.values, word === "drop");
      } catch (error) {
        return refuseError(`twitter queue ${word}`, error);
      }
    }
    if (extra.length || (word === "build" ? path !== undefined : typeof path !== "string")) return fail(word === "build" ? "build takes only flags" : `${word} needs the queue file`);
    const flags = parsed.values;
    const now = context.now?.() ?? new Date();
    try {
      if (word === "build") {
        const out = flags["out"] as string;
        if (existsSync(out) || queueExists(out)) return refuse("twitter queue build", "queueInvalid", `${out} exists; it is never overwritten`);
        const files = (flags["variations"] as string[] | undefined) ?? [];
        let targets;
        let lines: string[];
        try {
          targets = targetsOf(targetsGiven(flags["targets"] as string));
          lines = files.flatMap((f) => linesOf(readJson(f)));
        } catch (error) {
          return refuse("twitter queue build", "queueInvalid", error instanceof Error ? error.message : String(error));
        }
        const action = (flags["action"] as QueueAction | undefined) ?? "reply";
        let queue: Queue;
        try {
          queue = buildQueue({ account: flags["account"] as string, action, targets, lines, sources: [isInline(flags["targets"] as string) ? "inline" : flags["targets"] as string, ...files], seed: wholeFlag(flags, "seed", 1), now });
        } catch (error) {
          return refuse("twitter queue build", "queueInvalid", error instanceof Error ? error.message : String(error));
        }
        saveQueue(out, queue);
        return { code: 0, stdout: `log twitter queue build: ${out}: ${queue.items.length} ${action} items from ${new Set(lines).size} lines, nothing sent. Next: show, check, approve.` };
      }
      const file = path as string;
      if (word === "read") {
        const queue = load(file);
        return { code: 0, stdout: flags["json"] ? JSON.stringify(queue, null, 2) : showQueue(queue) };
      }
      if (word === "status") {
        const queue = load(file);
        const out = { account: queue.account, approvedBy: queue.approval?.by ?? null, approvalValid: !approvalProblem(queue), ...statusCounts(queue) };
        return { code: 0, stdout: flags["json"] ? JSON.stringify(out, null, 2) : JSON.stringify(out) };
      }
      if (word === "check") {
        const queue = load(file);
        const styleAccount = await findTwitterAccount(context.accounts, queue.account).catch(() => null);
        const problems = itemProblems(queue, styleAccount?.copyStyle);
        let priorSkipped: { handle: string | null; n: number }[] = [];
        if (queue.items.some((i) => i.action === "dm" && i.status === "pending") && flags["skipXChatCheck"] !== true) {
          const opened = await openTwitterAccount(context, "twitter queue check", queue.account);
          if (!opened.ok) return opened.result;
          context.err(queueLog(file, `reading ${queue.account}'s X Chat inbox to drop anyone already in a conversation (rule 87)`, now));
          const run = await opened.engine({ action: "xchatContacts" });
          if (!run.answer.ok) return refuse("twitter queue check", "xChatCheckFailed", run.answer.detail ?? run.answer.code ?? "the X Chat inbox read failed");
          const contacts = new Set(run.answer.contacts ?? []);
          for (const item of queue.items) {
            if (item.action === "dm" && item.status === "pending" && item.userId && contacts.has(item.userId)) {
              item.status = "skipped";
              item.result = "priorConversation: already in an X Chat conversation with this account (rule 87)";
              priorSkipped.push({ handle: item.handle ?? null, n: item.n });
            }
          }
          if (priorSkipped.length) saveQueue(file, queue);
        }
        const pending = queue.items.filter((i) => i.status === "pending").length;
        context.err(queueLog(file, `checked ${pending} pending: ${problems.length} failed, ${priorSkipped.length} dropped for a prior X Chat conversation (nothing sent)`, now));
        const priorLines = priorSkipped.map((p) => `  dropped #${p.n} @${p.handle ?? "?"}: already in an X Chat conversation`);
        if (flags["json"]) return { code: problems.length ? 1 : 0, stdout: JSON.stringify({ pending, problems, priorConversationDropped: priorSkipped }, null, 2) };
        return { code: problems.length ? 1 : 0, stdout: [`log twitter queue check: ${pending} pending, ${problems.length} failed, ${priorSkipped.length} dropped for a prior X Chat conversation, nothing sent.`, ...priorLines, ...problems.map((p) => `  #${p.n}: ${p.detail}`)].join("\n") };
      }
      if (word === "approve") {
        const queue = approveQueue(load(file), flags["by"] as string, now);
        saveQueue(file, queue);
        context.err(queueLog(file, `approved by ${queue.approval!.by}: ${queue.approval!.count} pending items as they stand now`, now));
        return { code: 0, stdout: `log twitter queue approve: ${file} approved by ${queue.approval!.by}, ${queue.approval!.count} pending items. Any edit voids it.` };
      }
      if (word === "plan") {
        const chance = (flags["likeChance"] as number | undefined) ?? 0.7;
        const start = typeof flags["start"] === "string" ? new Date(flags["start"] as string) : now;
        if (Number.isNaN(start.getTime())) return fail("--start is a time, e.g. 2026-10-26T09:00:00+07:00");
        let queue: Queue;
        try {
          queue = planQueue(load(file), { window: flags["window"] as string, limit: wholeFlag(flags, "limit", 0), start, minGap: wholeFlag(flags, "minGap", 120), like: flags["like"] === true, likeChance: chance }, systemRandom, now);
        } catch (error) {
          return fail(error instanceof Error ? error.message : String(error));
        }
        saveQueue(file, queue);
        const events = queue.randomRun!.events;
        const byN = new Map(queue.items.map((it) => [it.n, it]));
        const lines = events.map((e) => `  ${e.at}  ${e.kind.padEnd(5)} #${e.n} @${byN.get(e.n)?.handle ?? "?"}`);
        return { code: 0, stdout: [`log twitter queue plan: ${events.length} events across ${queue.randomRun!.window} from ${start.toISOString()}, at least ${queue.randomRun!.minGap}s apart. Saved in ${file}; nothing sent.`, ...lines].join("\n") };
      }
      if (word === "run") return await runCommand(context, file, flags);
      if (word === "add") {
        let targets;
        try {
          targets = targetsOf(targetsGiven(flags["targets"] as string));
        } catch (error) {
          return refuse("twitter queue add", "queueInvalid", error instanceof Error ? error.message : String(error));
        }
        const addition = { action: (flags["action"] as QueueAction | undefined) ?? "reply", targets, approvedBy: flags["by"] as string, window: typeof flags["window"] === "string" ? (flags["window"] as string) : "2h", minGap: flags["minGap"] === undefined ? undefined : wholeFlag(flags, "minGap", 120), at: now.toISOString() };
        if (liveLock(file)) {
          sendIncoming(file, addition);
          context.err(queueLog(file, `add: ${targets.length} ${addition.action} handed to the running run, approved by ${addition.approvedBy}`, now));
          return { code: 0, stdout: `log twitter queue add: ${targets.length} ${addition.action} handed to the run going on ${file}; it fits them between what is planned and sends them through the account's one X session (log: ${logPathOf(file)}).` };
        }
        const queue = load(file);
        let events;
        try {
          events = addToQueue(queue, addition, systemRandom, now);
        } catch (error) {
          return refuse("twitter queue add", "queueInvalid", error instanceof Error ? error.message : String(error));
        }
        saveQueue(file, queue);
        const byN = new Map(queue.items.map((it) => [it.n, it]));
        context.err(queueLog(file, `add: ${events.length} ${addition.action} added and planned, approved by ${addition.approvedBy}`, now));
        return { code: 0, stdout: [`log twitter queue add: ${events.length} ${addition.action} added to ${file} and fitted into its plan; no run is going, so start one with queue run --live (--keepOpen to keep taking more).`, ...events.map((e) => `  ${e.at}  #${e.n} @${byN.get(e.n)?.handle ?? "?"}`)].join("\n") };
      }
      if (word === "edit") {
        if (liveLock(file)) return refuse("twitter queue edit", "queueBusy", "a run is going on this queue: stop it with jobCancel, edit, then run it again (its saves would undo the edit)");
        const queue = load(file);
        const edited = queue.items.find((i) => i.n === wholeFlag(flags, "n", 0));
        const already = edited ? linesOut(queue, edited) : null;
        if (edited && already?.out) edited.sentLines = already.lines.slice(0, already.out);
        let event;
        let keptPost: string | null = null;
        try {
          keptPost = keptPostLink(queue.items.find((i) => i.n === wholeFlag(flags, "n", 0))?.text ?? "", String(flags["text"] ?? "").trim());
          event = editItem(queue, wholeFlag(flags, "n", 0), String(flags["text"] ?? ""), flags["by"] as string, systemRandom, now, typeof flags["window"] === "string" ? (flags["window"] as string) : "30m", flags["followUp"] === true);
        } catch (error) {
          return refuse("twitter queue edit", "queueInvalid", error instanceof Error ? error.message : String(error));
        }
        saveQueue(file, queue);
        const n = wholeFlag(flags, "n", 0);
        const item = queue.items.find((i) => i.n === n)!;
        context.err(queueLog(file, `edit: #${n} @${item.handle ?? "?"} has new copy, approved by ${flags["by"] as string}${event ? `, planned again at ${event.at}` : ""}`, now));
        const lines = item.text.split("\n").map((l) => `  ${l}`);
        const goneLine = already?.out ? [`${already.out} of its lines went out before this edit; ${item.sentLines?.length ? `the first ${item.sentLines.length} are the same in the new copy, so only what follows is sent` : "the new copy opens differently, so all of it is sent"}.`] : [];
        const keptLine = keptPost ? [`the new copy had no post link, so it kept #${n}'s post link above it: ${keptPost}. To open on a different post, put that link on the first line of --text.`] : [];
        return { code: 0, stdout: [`log twitter queue edit: #${n} @${item.handle ?? "?"} now reads:`, ...lines, ...goneLine, ...keptLine, `${event ? `planned at ${event.at}` : "keeps its planned time"}; the queue is approved again by ${flags["by"] as string}. Nothing sent.`].join("\n") };
      }
      let replies: number;
      try {
        replies = wholeFlag(flags, "replies", 1);
      } catch (error) {
        return fail(error instanceof Error ? error.message : String(error));
      }
      if (replies < 1) return fail("--replies must be at least 1");
      if (!liveLock(file)) return refuse("twitter queue nudge", "queueBusy", "no run is going on this queue: start one with queue run --live first");
      const total = addQueueNudge(file, replies);
      context.err(queueLog(file, `nudge: send the next ${total} replies now`, now));
      return { code: 0, stdout: `log twitter queue nudge: the run sends its next ${total} replies now (log: ${logPathOf(file)}).` };
    } catch (error) {
      return refuseError(`twitter queue ${word}`, error);
    }
  },
};
