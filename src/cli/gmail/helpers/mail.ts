import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { isErrorCode } from "../../../errors/catalog/index.ts";
import { findGmailAccount, gmailGate, recordGmailSession } from "../../../gmail/account/session/index.ts";
import { storeRead, waitCaughtUp } from "../../../inbox/catchUp/index.ts";
import { chatMessageCount, chatMessages, markBackfilled, readSourceFor, sourceLine } from "../../../inbox/dbRead/index.ts";
import { latestSeq } from "../../../inbox/store/index.ts";
import { guardSend } from "../../../inbox/claims/index.ts";
import type { SendGuard } from "../../../inbox/claims/index.ts";
import { confirmAnswer, rethrowFailure, runAction } from "../../../platformKit/action/index.ts";
import type { PlatformAccount, PlatformAnswer, PlatformEngineSpec } from "../../../platformKit/session/index.ts";
import { watermarkLine, watermarkReadingOf } from "../../../twitter/copy/watermark/index.ts";
import { JSON_FLAG, listOf, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseGated, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandContext, CommandInput, CommandResult, FlagSpec } from "../../runner/types.ts";
import { gateDeps } from "../../twitter/helpers/voice.ts";

type HeldGuard = Extract<SendGuard, { ok: true }>;

const ACCOUNT: FlagSpec = { name: "account", kind: "string", required: true, description: "The GMAIL socialAccount's accountName (its address)" };
const THREAD: FlagSpec = { name: "thread", kind: "string", required: true, description: "The conversation's id, from log gmail list (thread-f:…)" };
const THREAD_ID = /^thread-[af]:[a-z]?-?[0-9]+$/;

const threadRefusal = (name: string, thread: string) => (THREAD_ID.test(thread) ? null : refuse(name, "chatNotFound", `"${thread}" is no Gmail conversation: take the thread-f:… id from log gmail list`));
const APPROVED_BY: FlagSpec = { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" };
const OVER_GATE: FlagSpec = { name: "overGate", kind: "boolean", description: "the owner said to send this exact email over the voice gate's refusal: its SubQ read is skipped, the AI artifact check still runs; only when the owner said so for this email (rule 137)" };
const FILES: FlagSpec = { name: "file", kind: "list", description: "Files to attach, comma-separated, at most 25 MB together" };
const DRAFT: FlagSpec = { name: "draft", kind: "boolean", description: "Save it in Gmail's Drafts instead of sending it" };
const TEXT: FlagSpec = { name: "text", kind: "string", required: true, description: "The email's words, as the owner gave them; a blank line starts a new paragraph" };
const PERSON = /^(.*?)\s*<([^<>]+)>$/;
const FILES_LIMIT = 25 * 1024 * 1024;
export const GMAIL_CHANGES = ["read", "unread", "archive", "inbox", "trash", "star", "unstar", "notSpam"] as const;

interface ListedThread {
  id: string;
  subject: string;
  snippet: string;
  at: string | null;
  from: string[];
  messages: number;
  unread: boolean;
  draft: boolean;
  files: number;
}

interface ReadMessage {
  content?: unknown;
  id: string;
  at: string | null;
  from: string | null;
  fromMe?: boolean;
  to: string[];
  cc: string[];
  text: string | null;
  draft: boolean;
  attachments: { name: string; size: number; path?: string }[];
}

async function openAccount(context: CommandContext, name: string, ref: unknown): Promise<{ ok: true; account: PlatformAccount } | { ok: false; result: CommandResult }> {
  const account = await findGmailAccount(context.accounts, String(ref));
  const gate = gmailGate(account);
  if (!gate.ok) return { ok: false, result: refuse(name, gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail) };
  if (!context.directGmail) return { ok: false, result: refuse(name, "engineNotBuilt", "the direct-API engine isn't wired in this context") };
  return { ok: true, account };
}

async function ask(context: CommandContext, account: PlatformAccount, spec: PlatformEngineSpec): Promise<PlatformAnswer> {
  const run = context.directGmail!(account, spec);
  await recordGmailSession(context.accounts, account, run, context.now?.() ?? new Date());
  return run.answer;
}

function failed(name: string, answer: PlatformAnswer): CommandResult {
  const detail = `${answer.detail ?? "no answer"}`;
  return isErrorCode(answer.code) ? refuse(name, answer.code, detail) : { code: 1, stderr: `log ${name}: ${answer.code ?? "failed"}: ${detail}` };
}

const asJson = (account: PlatformAccount, body: object) => JSON.stringify({ engine: "directApi", platform: "gmail", account: account.accountName, ...body }, null, 2);
const when = (at: string | null) => (at ? at.slice(0, 16).replace("T", " ") : "no date");

export const GMAIL_LIST_USAGE = [
  'Usage: log gmail list --account <accountName> [--query "<search>"] [--limit <n>] [--page <n>] [--json]',
  "Lists the account's emails, newest first, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/bv, no browser). --query takes what Gmail's search box takes: in:inbox (the default), in:spam, in:sent, is:unread, from:sam, or plain words. Nothing is marked read.",
].join("\n");

export const GMAIL_LIST_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "List or search the account's emails, newest first, marking nothing read",
      positionals: [],
      flags: [
        ACCOUNT,
        { name: "query", kind: "string", description: "What Gmail's search box takes: in:spam, is:unread, from:sam, words (default in:inbox)" },
        { name: "limit", kind: "integer", min: 1, max: 100, description: "How many conversations (default 25, at most 100)" },
        { name: "page", kind: "integer", min: 0, max: 200, description: "Which page, from 0, for older ones" },
        JSON_FLAG,
      ],
    },
  ],
};

export const gmailListCommand: Command = {
  usage: GMAIL_LIST_USAGE,
  platform: "gmail",
  name: "list",
  effect: "read",
  input: GMAIL_LIST_INPUT,
  summary: "List or search a Gmail account's emails, on the direct-API engine, marking nothing read",
  args: '--account <a> [--query "<search>"] [--limit <n>] [--page <n>] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_LIST_INPUT));
    if (!parsed.ok) return refuseInput("gmail list", parsed.error, GMAIL_LIST_USAGE);
    if (parsed.positionals.length) return refuseInput("gmail list", "takes no words, only flags", GMAIL_LIST_USAGE);
    try {
      const opened = await openAccount(context, "gmail list", parsed.flags["account"]);
      if (!opened.ok) return opened.result;
      const query = typeof parsed.flags["query"] === "string" && parsed.flags["query"].trim() ? parsed.flags["query"].trim() : "in:inbox";
      context.err(`${opened.account.accountName}: ${query} on the direct-API engine`);
      const answer = await ask(context, opened.account, { action: "threads", query, limit: numberOf(parsed, "limit") ?? 25, page: numberOf(parsed, "page") ?? 0 });
      if (!answer.ok) return failed("gmail list", answer);
      if (parsed.flags["json"]) return { code: 0, stdout: asJson(opened.account, { ...answer, query }) };
      const threads = (answer.threads as ListedThread[] | undefined) ?? [];
      const unread = typeof answer.inboxUnread === "number" ? `, ${answer.inboxUnread} unread in the inbox` : "";
      const lines = threads.map((t) => `  ${when(t.at)}  ${t.unread ? "unread  " : ""}${t.draft ? "draft  " : ""}${t.from.join(", ") || "no sender"}: ${t.subject || "(no subject)"}${t.messages > 1 ? ` (${t.messages})` : ""}${t.files ? `, ${t.files} file(s)` : ""}\n    ${t.snippet.slice(0, 160)}\n    ${t.id}`);
      return { code: 0, stdout: [`log gmail list: ${threads.length} conversation(s) for ${query}${unread}${answer.more ? ", older ones with --page" : ""}:`, ...lines].join("\n") };
    } catch (error) {
      return refuseError("gmail list", error);
    }
  },
};

export const GMAIL_READ_USAGE = [
  "Usage: log gmail read --account <accountName> --thread <threadId> [--quotes] [--saveTo <folder>] [--json]",
  "Reads one conversation, oldest email first, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/fd, no browser). It stays unread in Gmail. Quoted earlier emails are left out unless --quotes; --saveTo also downloads the attachments there.",
].join("\n");

export const GMAIL_READ_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Read one email conversation, leaving it unread in Gmail",
      positionals: [],
      flags: [ACCOUNT, THREAD, { name: "quotes", kind: "boolean", description: "Keep the earlier emails each one quotes" }, { name: "saveTo", kind: "string", description: "Download the attachments into this folder" }, JSON_FLAG],
    },
  ],
};

const STORED_EMAILS = 200;

export function keepRead(account: string, thread: string, answer: PlatformAnswer, now: Date, quoted: boolean): void {
  if (quoted) return;
  const messages = (answer.messages as ReadMessage[] | undefined) ?? [];
  for (const m of messages) {
    if (m.draft || !m.at) continue;
    const who = PERSON.exec(m.from ?? "");
    const address = (who?.[2] ?? m.from ?? "?").trim().toLowerCase();
    storeRead("gmail", account, thread, "dm", { id: m.id, at: m.at, from: m.fromMe ? "me" : who?.[1]?.trim() || address, fromId: address, fromMe: m.fromMe === true, text: m.text ?? "", chatName: String(answer.subject ?? "") || null, attachments: m.attachments.map((a) => ({ name: a.name, ...(a.path ? { path: a.path } : {}) })), content: m.content }, now, "backfill");
  }
  markBackfilled("gmail", account, thread, now);
}

export const gmailReadCommand: Command = {
  usage: GMAIL_READ_USAGE,
  platform: "gmail",
  name: "read",
  effect: "read",
  input: GMAIL_READ_INPUT,
  summary: "Read one Gmail conversation, on the direct-API engine, leaving it unread",
  args: "--account <a> --thread <id> [--quotes] [--saveTo <folder>] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_READ_INPUT));
    if (!parsed.ok) return refuseInput("gmail read", parsed.error, GMAIL_READ_USAGE);
    if (parsed.positionals.length) return refuseInput("gmail read", "takes no words, only flags", GMAIL_READ_USAGE);
    try {
      const unknown = threadRefusal("gmail read", String(parsed.flags["thread"]));
      if (unknown) return unknown;
      const opened = await openAccount(context, "gmail read", parsed.flags["account"]);
      if (!opened.ok) return opened.result;
      const saveTo = typeof parsed.flags["saveTo"] === "string" ? resolve(parsed.flags["saveTo"]) : null;
      const thread = String(parsed.flags["thread"]);
      const account = opened.account.accountName;
      if (!saveTo && parsed.flags["quotes"] !== true && parsed.flags["json"] !== true) {
        const started = performance.now();
        const source = await readSourceFor("gmail", account, thread, chatMessageCount("gmail", account, thread), STORED_EMAILS);
        if (source.from === "refused") return refuse("gmail read", "accountBehind", source.refused);
        if (source.from === "db") {
          context.err(sourceLine(source, "Gmail", account, performance.now() - started));
          const stored = chatMessages("gmail", account, thread, STORED_EMAILS);
          return { code: 0, stdout: [`log gmail read: ${stored.length} email(s) in ${thread}, from the .db (checked against Gmail every 5 minutes; --saveTo, --quotes and --json read Gmail itself)`, ...stored.map((m) => [`--- ${when(m.at)}  ${m.from}`, m.text ?? "", ...(m.attachments ?? []).map((a) => `[file] ${a.name}`)].join("\n"))].join("\n\n") };
        }
      }
      context.err(`${account}: reading ${thread} on the direct-API engine`);
      const answer = await ask(context, opened.account, { action: "read", thread: String(parsed.flags["thread"]), quotes: parsed.flags["quotes"] === true, ...(saveTo ? { saveTo } : {}) });
      if (!answer.ok) return failed("gmail read", answer);
      keepRead(account, thread, answer, context.now?.() ?? new Date(), parsed.flags["quotes"] === true);
      if (parsed.flags["json"]) return { code: 0, stdout: asJson(opened.account, answer) };
      const messages = (answer.messages as ReadMessage[] | undefined) ?? [];
      const blocks = messages.map((m) => [`--- ${when(m.at)}  ${m.from ?? "?"} to ${m.to.join(", ") || "nobody"}${m.cc.length ? `, cc ${m.cc.join(", ")}` : ""}${m.draft ? "  (draft, not sent)" : ""}`, m.text ?? "", ...m.attachments.map((a) => `[file] ${a.name} (${Math.round(a.size / 1024)} KB)${a.path ? ` saved to ${a.path}` : ""}`)].join("\n"));
      return { code: 0, stdout: [`log gmail read: ${answer.subject || "(no subject)"}, ${messages.length} email(s)`, ...blocks].join("\n\n") };
    } catch (error) {
      return refuseError("gmail read", error);
    }
  },
};

interface Outgoing {
  name: string;
  spec: PlatformEngineSpec;
  to: string;
  chat: string;
  text: string;
  shown: string[];
}

function filesOf(name: string, files: string[]): { ok: true; files: string[] } | { ok: false; result: CommandResult } {
  const paths = files.map((f) => resolve(f));
  const missing = paths.find((f) => !existsSync(f) || !statSync(f).isFile());
  if (missing) return { ok: false, result: refuseInput(name, `no such file ${missing}`, "") };
  if (paths.reduce((sum, f) => sum + statSync(f).size, 0) > FILES_LIMIT) return { ok: false, result: refuseInput(name, "the files are over Gmail's 25 MB together", "") };
  return { ok: true, files: paths };
}

async function deliver(context: CommandContext, flags: Record<string, unknown>, out: Outgoing): Promise<CommandResult> {
  const live = flags["live"] === true;
  const draft = flags["draft"] === true;
  const approvedBy = typeof flags["approvedBy"] === "string" ? flags["approvedBy"].trim() : "";
  if (!out.text.trim()) return refuseInput(out.name, "--text can't be empty", "");
  if (live && !approvedBy) return refuse(out.name, "notApproved", "--live needs --approvedBy <who> (rule 8)");
  const watermark = watermarkReadingOf(out.text);
  if (watermark.level === "artifacts") return refuse(out.name, "aiArtifacts", `the copy carries what AI chat interfaces leave in text: ${watermark.findings.filter((f) => f.deterministic).map((f) => `${f.label} ×${f.count}`).join(", ")}`);
  const attached = filesOf(out.name, flags["file"] === undefined ? [] : listOf({ flags } as never, "file") ?? []);
  if (!attached.ok) return attached.result;
  const opened = await openAccount(context, out.name, flags["account"]);
  if (!opened.ok) return opened.result;
  const { account } = opened;
  const verb = draft ? "save as a draft" : "send";
  if (!live && flags["json"]) return { code: 0, stdout: asJson(account, { ok: true, dryRun: true, ...out.spec, files: attached.files, draft, watermark }) };
  if (!live) return { code: 0, stdout: [`log ${out.name}: dry run: ${account.accountName} would ${verb}:`, ...out.shown, ...attached.files.map((f) => `file: ${f}`), "", out.text, "", watermarkLine(watermark), `Nothing was sent. --live --approvedBy <who> does it (rule 8)${draft ? "" : "; --draft only saves it in Drafts"}.`].join("\n") };
  context.err(`${account.accountName}: ${verb} to ${out.to} on the direct-API engine, approved by ${approvedBy}`);
  const acted = await runAction<HeldGuard, PlatformAnswer>({
    gate: async () => {
      const caught = await waitCaughtUp("gmail", account.accountName);
      if (!caught.ok) return { ok: false, code: "accountBehind", detail: caught.refused };
      const readUpTo = latestSeq();
      if (!draft && flags["overGate"] === true) context.err(`${account.accountName}: --overGate: the owner said to send this email over the voice gate, so its read is skipped; the AI artifact check passed (rule 137)`);
      else if (!draft) {
        const voiced = await gateDeps.gate(context, { platform: "gmail", account: account.accountName, to: out.to, text: out.text, conversationId: out.chat });
        if (!voiced.ok) return { ok: false, code: "voiceGateFailed", detail: voiced.refused };
        context.err(voiced.line);
      }
      const guard = guardSend({ platform: "gmail", account: account.accountName, conversationId: out.chat }, undefined, { readUpTo });
      return guard.ok ? { ok: true, held: guard } : { ok: false, code: "chatClaimedElsewhere", detail: guard.refused };
    },
    act: async (guard) => {
      const step = guard.part(0, out.text);
      if (step !== "go") return { ok: false, code: step === "alreadySent" ? "alreadySent" : "claimLost", detail: step === "alreadySent" ? "this same email already went out in this conversation" : "the claim on this conversation was lost, so nothing was sent" };
      const answer = await ask(context, account, { ...out.spec, files: attached.files, draft, live: true, approvedBy });
      if (answer.ok) guard.partSent(0, out.text, String(answer.messageId ?? ""));
      return answer;
    },
    confirm: confirmAnswer,
  });
  const answer = acted.answer;
  if (acted.held) acted.held.done(answer?.ok ? "sent" : "failed", `${draft ? "draft: " : ""}${out.text.slice(0, 300)}`);
  rethrowFailure(acted);
  if (!acted.held) return refuseGated(out.name, acted, "chatClaimedElsewhere");
  if (!answer?.ok) return failed(out.name, answer ?? ({ ok: false, code: "engineNoAnswer", detail: "Gmail gave no answer; check the mailbox before trying again" } as PlatformAnswer));
  if (flags["json"]) return { code: 0, stdout: asJson(account, { approvedBy, ...answer }) };
  return { code: 0, stdout: `log ${out.name}: ${account.accountName} ${draft ? "saved a draft for" : "sent"} "${answer.subject}" to ${[...((answer.to as string[]) ?? []), ...((answer.cc as string[]) ?? [])].join(", ")} (${answer.thread}).` };
}

const LIVE: FlagSpec = { name: "live", kind: "boolean", live: true, description: "Do it in Gmail, only when the owner asked (rule 8); without it a dry run contacts nothing" };

export const GMAIL_SEND_USAGE = [
  'Usage: log gmail send --account <accountName> --to <address[,address]> --subject "<subject>" --text "<email>" [--cc <a,b>] [--bcc <a,b>] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]',
  "Sends one new email as the account, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/s, no browser): the email is saved as a draft, then that same draft is sent, as Gmail's compose does. --draft stops after saving it.",
  "A dry run unless --live, which needs --approvedBy (rule 8). Gmail's answer decides: code 0 is sent, anything else stops with nothing retried (rule 94), and the draft stays in Drafts. The voice gate reads it first unless the owner said to send it anyway (--overGate). No signature is added.",
].join("\n");

export const GMAIL_SEND_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      effect: "write",
      summary: "Send one new email, or save it as a draft; a dry run unless --live",
      positionals: [],
      flags: [
        ACCOUNT,
        { name: "to", kind: "list", required: true, description: "Who it goes to: addresses, comma-separated" },
        { name: "subject", kind: "string", required: true, description: "The subject line" },
        TEXT,
        { name: "cc", kind: "list", description: "Who gets a copy" },
        { name: "bcc", kind: "list", description: "Who gets a copy the others don't see" },
        FILES,
        DRAFT,
        OVER_GATE,
        APPROVED_BY,
        LIVE,
        JSON_FLAG,
      ],
    },
  ],
};

export const gmailSendCommand: Command = {
  usage: GMAIL_SEND_USAGE,
  platform: "gmail",
  name: "send",
  effect: "write",
  input: GMAIL_SEND_INPUT,
  summary: "Send one new email from a Gmail account, or save it as a draft, on the direct-API engine; a dry run unless --live",
  args: '--account <a> --to <a,b> --subject "<s>" --text "<email>" [--cc <a,b>] [--bcc <a,b>] [--file <paths>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_SEND_INPUT));
    if (!parsed.ok) return refuseInput("gmail send", parsed.error, GMAIL_SEND_USAGE);
    if (parsed.positionals.length) return refuseInput("gmail send", "takes no words, only flags", GMAIL_SEND_USAGE);
    const to = listOf(parsed, "to") ?? [];
    const cc = listOf(parsed, "cc") ?? [];
    const bcc = listOf(parsed, "bcc") ?? [];
    const subject = String(parsed.flags["subject"]);
    const text = String(parsed.flags["text"]);
    if (!to.length) return refuseInput("gmail send", "--to needs an address", GMAIL_SEND_USAGE);
    try {
      return await deliver(context, parsed.flags, { name: "gmail send", spec: { action: "send", to, cc, bcc, subject, text }, to: to.join(", "), chat: `new:${to.join(",").toLowerCase()}`, text, shown: [`to: ${to.join(", ")}`, ...(cc.length ? [`cc: ${cc.join(", ")}`] : []), ...(bcc.length ? [`bcc: ${bcc.join(", ")}`] : []), `subject: ${subject}`] });
    } catch (error) {
      return refuseError("gmail send", error);
    }
  },
};

export const GMAIL_REPLY_USAGE = [
  'Usage: log gmail reply --account <accountName> --thread <threadId> --text "<email>" [--all] [--file <path[,path]>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]',
  "Answers the newest email of a conversation as the account, on the direct-API engine (vendor/workingGmail, Gmail's own /sync/u/0/i/s, no browser), with Gmail's quote under it. It goes to the sender, or their reply-to address; --all adds everyone else. --draft only saves it.",
  "A dry run unless --live, which needs --approvedBy (rule 8). Gmail's answer decides: code 0 is sent, anything else stops with nothing retried (rule 94), and the draft stays in Drafts. The voice gate reads it first unless the owner said to send it anyway (--overGate). No signature is added.",
].join("\n");

export const GMAIL_REPLY_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      effect: "write",
      summary: "Answer an email conversation, or save the answer as a draft; a dry run unless --live",
      positionals: [],
      flags: [ACCOUNT, THREAD, TEXT, { name: "all", kind: "boolean", description: "Reply to everyone on the email, not only its sender" }, FILES, DRAFT, OVER_GATE, APPROVED_BY, LIVE, JSON_FLAG],
    },
  ],
};

export const gmailReplyCommand: Command = {
  usage: GMAIL_REPLY_USAGE,
  platform: "gmail",
  name: "reply",
  effect: "write",
  input: GMAIL_REPLY_INPUT,
  summary: "Answer a Gmail conversation, or save the answer as a draft, on the direct-API engine; a dry run unless --live",
  args: '--account <a> --thread <id> --text "<email>" [--all] [--file <paths>] [--draft] [--overGate] [--approvedBy <who>] [--live] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_REPLY_INPUT));
    if (!parsed.ok) return refuseInput("gmail reply", parsed.error, GMAIL_REPLY_USAGE);
    if (parsed.positionals.length) return refuseInput("gmail reply", "takes no words, only flags", GMAIL_REPLY_USAGE);
    const thread = String(parsed.flags["thread"]);
    const text = String(parsed.flags["text"]);
    const everyone = parsed.flags["all"] === true;
    try {
      const unknown = threadRefusal("gmail reply", String(parsed.flags["thread"]));
      if (unknown) return unknown;
      return await deliver(context, parsed.flags, { name: "gmail reply", spec: { action: "reply", thread, text, everyone }, to: thread, chat: thread, text, shown: [`in: ${thread}`, `to: the newest email's sender${everyone ? " and everyone on it" : ""}`] });
    } catch (error) {
      return refuseError("gmail reply", error);
    }
  },
};

export const GMAIL_CHANGE_USAGE = [
  `Usage: log gmail change --account <accountName> --thread <threadId> --to <${GMAIL_CHANGES.join("|")}> [--approvedBy <who>] [--live] [--json]`,
  "Changes one conversation in Gmail on the direct-API engine (vendor/workingGmail, no browser): marks it read or unread, archives it, puts it back in the inbox, moves it to Trash (Gmail keeps it 30 days), stars or unstars it, or takes it out of Spam. A dry run unless --live, which needs --approvedBy (rule 8).",
].join("\n");

export const GMAIL_CHANGE_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      effect: "write",
      summary: "Mark a conversation read or unread, archive, trash, star it or take it out of Spam; a dry run unless --live",
      positionals: [],
      flags: [ACCOUNT, THREAD, { name: "to", kind: "enum", values: GMAIL_CHANGES, required: true, description: "What to do with it" }, APPROVED_BY, LIVE, JSON_FLAG],
    },
  ],
};

export const gmailChangeCommand: Command = {
  usage: GMAIL_CHANGE_USAGE,
  platform: "gmail",
  name: "change",
  effect: "write",
  input: GMAIL_CHANGE_INPUT,
  summary: "Mark a Gmail conversation read or unread, archive, trash, star it or take it out of Spam; a dry run unless --live",
  args: "--account <a> --thread <id> --to <change> [--approvedBy <who>] [--live] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_CHANGE_INPUT));
    if (!parsed.ok) return refuseInput("gmail change", parsed.error, GMAIL_CHANGE_USAGE);
    if (parsed.positionals.length) return refuseInput("gmail change", "takes no words, only flags", GMAIL_CHANGE_USAGE);
    const thread = String(parsed.flags["thread"]);
    const change = String(parsed.flags["to"]);
    const approvedBy = typeof parsed.flags["approvedBy"] === "string" ? parsed.flags["approvedBy"].trim() : "";
    const live = parsed.flags["live"] === true;
    if (live && !approvedBy) return refuse("gmail change", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    try {
      const unknown = threadRefusal("gmail change", String(parsed.flags["thread"]));
      if (unknown) return unknown;
      const opened = await openAccount(context, "gmail change", parsed.flags["account"]);
      if (!opened.ok) return opened.result;
      if (!live) return { code: 0, stdout: `log gmail change: dry run: ${opened.account.accountName} would set ${thread} to ${change}. Nothing was changed. --live --approvedBy <who> does it (rule 8).` };
      context.err(`${opened.account.accountName}: ${thread} to ${change} on the direct-API engine, approved by ${approvedBy}`);
      const answer = await ask(context, opened.account, { action: "change", thread, change, live: true, approvedBy });
      if (!answer.ok) return failed("gmail change", answer);
      if (parsed.flags["json"]) return { code: 0, stdout: asJson(opened.account, { approvedBy, ...answer }) };
      return { code: 0, stdout: `log gmail change: ${thread} is set to ${change} (${answer.emails} email(s)), on Gmail's own answer.` };
    } catch (error) {
      return refuseError("gmail change", error);
    }
  },
};
