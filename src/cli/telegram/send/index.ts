import { watermarkLine, watermarkReadingOf } from "../../../twitter/copy/watermark/index.ts";
import { incomingSince, interruptedLines } from "../../../inbox/watch/index.ts";
import type { InboxMessage } from "../../../inbox/watch/index.ts";
import { latestSeq } from "../../../inbox/store/index.ts";
import { storeRead, waitCaughtUp } from "../../../inbox/catchUp/index.ts";
import { guardSend } from "../../../inbox/claims/index.ts";
import type { SendGuard } from "../../../inbox/claims/index.ts";
import { confirmParts, rethrowFailure, runAction } from "../../../platformKit/action/index.ts";
import { profileFor, readProfiles, splitPlan } from "../../../voice/pairs/index.ts";
import type { VoiceProfile } from "../../../voice/pairs/index.ts";
import type { PlatformAnswer } from "../../../platformKit/session/index.ts";
import { gateDeps } from "../../twitter/helpers/voice.ts";
import { parseArgs, parserSpecOf, refuse, refuseError, refuseGated, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";
import { ACCOUNT_FLAG, APPROVED_FLAG, CHAT_FLAG, JSON_FLAG, LIVE_FLAG, engineJson, failedLine, openTelegram, textOf } from "../helpers.ts";

type HeldGuard = Extract<SendGuard, { ok: true }>;

interface FoundChat { id: string; kind: string; title: string }
interface SentOne { id: string | null; at?: string }

export const telegramSendDeps: { profiles: () => Record<string, VoiceProfile>; wait: (ms: number) => Promise<void>; incoming: (account: string, chat: string, since: string) => InboxMessage[]; now: () => Date } = {
  profiles: () => readProfiles(),
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
  incoming: (account, chat, since) => incomingSince("telegram", account, chat, since),
  now: () => new Date(),
};

export const TELEGRAM_SEND_USAGE = [
  'Usage: log telegram send --account <a> --chat <id|@name|title> --text "<message>" [--asOne] [--overGate] [--followUp] [--approvedBy <who>] [--live] [--json]',
  "Sends a message to a Telegram DM, group or channel on the direct-API engine (messages.sendMessage, no browser). The chat is found first (its id from log telegram chats, an @username, or a title that matches one chat; rule 79).",
  "A draft written on several lines goes out one message per line (rule 90); a one-line draft is split the way the owner writes in that chat, and --asOne always sends one. Without --live it is a dry run and Telegram is not contacted for the send. --live sends it, only when the owner asked, and needs --approvedBy (rule 8). Before sending it waits for the account's watcher to catch up, passes the voice gate (rule 137) and claims the chat (rule 133); if they write while it is going out, the rest is held (rule 109). Telegram's answer decides: a message id is sent, anything else stops the run with nothing retried (rule 94). The governor counts each message as a write. The copy is read for what AI chat interfaces leave in text first (rule 111). --overGate, only when the owner said to send this exact message over the gate, skips the voice gate's read; the AI artifact check still runs (rule 152).",
].join("\n");

export const TELEGRAM_SEND_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      effect: "write",
      summary: "Send a message on Telegram; a dry run unless --live",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        CHAT_FLAG,
        { name: "text", kind: "string", required: true, description: "The message, as the owner gave it" },
        { name: "asOne", kind: "boolean", description: "Send it as one message, never split" },
        { name: "overGate", kind: "boolean", description: "the owner said to send this exact message over the voice gate's refusal: its SubQ read is skipped, the AI artifact check still runs; only when he said so for this message (rule 152)" },
        { name: "followUp", kind: "boolean", description: "the owner asked for this follow-up, so the already-answered check lets it through; the voice gate still runs" },
        APPROVED_FLAG,
        LIVE_FLAG,
        JSON_FLAG,
      ],
    },
  ],
};

export const telegramSendCommand: Command = {
  usage: TELEGRAM_SEND_USAGE,
  platform: "telegram",
  name: "send",
  effect: "write",
  input: TELEGRAM_SEND_INPUT,
  summary: "Send a message to a Telegram DM, group or channel through the claim, governor and voice gate; a dry run unless --live",
  args: '--account <a> --chat <id|@username|title> --text "<message>" [--asOne] [--overGate] [--followUp] [--approvedBy <who>] [--live] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_SEND_INPUT));
    if (!parsed.ok) return refuseInput("telegram send", parsed.error, TELEGRAM_SEND_USAGE);
    if (parsed.positionals.length) return refuseInput("telegram send", "takes no words, only flags", TELEGRAM_SEND_USAGE);
    const said = textOf(parsed.flags, "chat");
    const text = String(parsed.flags["text"] ?? "");
    const approvedBy = textOf(parsed.flags, "approvedBy");
    const live = parsed.flags["live"] === true;
    const json = parsed.flags["json"] === true;
    if (!said || !text.trim()) return refuseInput("telegram send", "--chat and --text can't be empty", TELEGRAM_SEND_USAGE);
    if (live && !approvedBy) return refuse("telegram send", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    const watermark = watermarkReadingOf(text);
    if (watermark.level === "artifacts") return refuse("telegram send", "aiArtifacts", `the copy carries what AI chat interfaces leave in text: ${watermark.findings.filter((f) => f.deterministic).map((f) => `${f.label} ×${f.count}`).join(", ")}`);
    try {
      const opened = await openTelegram(context, "telegram send", String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      const account = opened.account;
      const found = opened.direct({ action: "find", chat: said });
      if (!found.answer.ok) return json ? { code: 1, stdout: engineJson(account, found.answer) } : failedLine("telegram send", account, found.answer);
      const chat = found.answer.chat as FoundChat;
      const label = `${chat.title} (${chat.id})`;
      const profiles = telegramSendDeps.profiles();
      const profile = profileFor({ profiles }, { platform: "telegram", conversationId: chat.id });
      const plan = splitPlan(text, profile?.key === `chat:telegram:${chat.id}` ? profile : null, parsed.flags["asOne"] === true, profiles.everyone?.startRates ?? {});
      const planLine = `${plan.parts.length === 1 ? "as one message" : `as ${plan.parts.length} messages, ${plan.gapSeconds} s apart`} (${plan.why})`;
      context.err(`${account.accountName}: ${watermarkLine(watermark)}`);
      if (!live && json) return { code: 0, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ok: true, dryRun: true, chat, split: { parts: plan.parts, gapSeconds: plan.gapSeconds, why: plan.why }, watermark }, null, 2) };
      if (!live) return { code: 0, stdout: [`log telegram send: dry run: ${account.accountName} would send to ${label} ${planLine}:`, ...plan.parts.map((p, i) => `  ${i + 1}. ${p}`), watermarkLine(watermark), "Nothing was sent. --live --approvedBy <who> sends it (rule 8); --asOne sends it as one message."].join("\n") };
      context.err(`${account.accountName}: send to ${label} ${planLine} on the direct-API engine, approved by ${approvedBy}`);
      const sending = { movedOn: [] as string[], sent: [] as PlatformAnswer[], interrupted: [] as InboxMessage[], fenced: false };
      const acted = await runAction<HeldGuard, typeof sending>({
        gate: async () => {
          const caught = await waitCaughtUp("telegram", account.accountName);
          if (!caught.ok) return { ok: false, code: "accountBehind", detail: caught.refused };
          const readUpTo = latestSeq();
          if (parsed.flags["overGate"] === true) {
            const same = gateDeps.same({ platform: "telegram", account: account.accountName, to: chat.title, text });
            if (!same.ok) return { ok: false, code: "sameAsSent", detail: same.refused };
            context.err(`${account.accountName}: --overGate: the owner said to send this message over the voice gate, so its read is skipped; the AI artifact check passed (rule 152)`);
          } else {
            const voiced = await gateDeps.gate(context, { platform: "telegram", account: account.accountName, to: chat.title, text, conversationId: chat.id, ...(parsed.flags["followUp"] === true ? { followUp: true } : {}) });
            if (!voiced.ok) return { ok: false, code: "voiceGateFailed", detail: voiced.refused };
            context.err(voiced.line);
          }
          const guard = guardSend({ platform: "telegram", account: account.accountName, conversationId: chat.id }, undefined, { readUpTo });
          return guard.ok ? { ok: true, held: guard } : { ok: false, code: "chatClaimedElsewhere", detail: guard.refused };
        },
        act: async (guard) => {
          const startedAt = telegramSendDeps.now().toISOString();
          for (const [i, part] of plan.parts.entries()) {
            if (i) {
              await telegramSendDeps.wait(plan.gapSeconds * 1000);
              sending.interrupted = telegramSendDeps.incoming(account.accountName, chat.id, startedAt);
              if (sending.interrupted.length) break;
            }
            const step = guard.part(i, part);
            if (step === "lost") {
              sending.fenced = true;
              break;
            }
            if (step === "movedOn") {
              sending.movedOn = guard.heard();
              break;
            }
            if (step === "alreadySent") {
              sending.sent.push({ ok: true, event: "sent", sent: [] } as PlatformAnswer);
              continue;
            }
            const run = opened.direct({ action: "send", chat: chat.id, lines: [part], live: true, approvedBy });
            sending.sent.push(run.answer);
            if (!run.answer.ok) break;
            const one = ((run.answer.sent as SentOne[] | undefined) ?? [])[0];
            guard.partSent(i, part, one?.id ?? null);
            const now = telegramSendDeps.now();
            if (one?.id) storeRead("telegram", account.accountName, chat.id, chat.id.startsWith("user:") ? "dm" : chat.kind === "channel" ? "channel" : "group", { id: one.id, at: one.at ?? now.toISOString(), from: "me", fromMe: true, text: part, chatName: chat.title }, now, "live");
            context.err(`  ${i + 1}/${plan.parts.length} sent ${one?.id ?? ""}: ${part}`);
          }
          return sending;
        },
        confirm: (s) => confirmParts({ sent: s.sent.filter((a) => a.ok).length, total: plan.parts.length, interrupted: s.interrupted.length > 0, movedOn: s.movedOn.length > 0, lost: s.fenced, last: s.sent[s.sent.length - 1] }),
      });
      if (acted.held) {
        const ok = sending.sent.filter((a) => a.ok).length;
        acted.held.done(sending.interrupted.length ? "interrupted" : ok === plan.parts.length ? "sent" : "failed", `${ok} of ${plan.parts.length}${sending.fenced ? ", then the claim on this chat was lost, so the rest was held" : ""}: ${plan.parts.slice(0, ok).join(" / ").slice(0, 300)}`);
      }
      rethrowFailure(acted);
      if (!acted.held) return refuseGated("telegram send", acted, "chatClaimedElsewhere");
      const { movedOn, sent, interrupted } = sending;
      if (movedOn.length) return refuse("telegram send", "chatMovedOn", `>>> THEY WROTE AFTER THE GATE READ THE CHAT: nothing was sent, so answer what they said first.\n${movedOn.map((m) => `  ${m}`).join("\n")}`);
      const done = sent.filter((a) => a.ok);
      const last = sent[sent.length - 1];
      const code = done.length === plan.parts.length ? 0 : 1;
      if (json) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, approvedBy, chat, split: { parts: plan.parts, gapSeconds: plan.gapSeconds, why: plan.why }, watermark, sent, interrupted }, null, 2) };
      if (interrupted.length) return { code, stdout: interruptedLines(account.accountName, interrupted, plan.parts.slice(done.length), done.length, plan.parts.length).join("\n") };
      if (code === 0) return { code, stdout: `log telegram send: ${account.accountName} sent ${done.length} message(s) to ${label}${done.length > 1 ? `, ${plan.gapSeconds} s apart` : ""}.` };
      return { code, stdout: `log telegram send: ${account.accountName}: ${done.length} of ${plan.parts.length} sent, then ${last?.code}: ${last?.detail ?? ""}. What was sent stays sent; nothing is retried (rule 94).` };
    } catch (error) {
      return refuseError("telegram send", error);
    }
  },
};
