import { actOnEngine } from "../../../platformKit/action/index.ts";
import { parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult } from "../../runner/types.ts";
import { ACCOUNT_FLAG, APPROVED_FLAG, CHAT_FLAG, JSON_FLAG, LIVE_FLAG, engineJson, failedLine, openTelegram, textOf } from "../helpers.ts";

interface ChatRow { id: string; kind: string; title: string; username?: string | null; members?: number | null; about?: string | null; left?: boolean; creator?: boolean }
interface Answered { constructor?: string; updates?: string[] }
interface Confirmed { method?: string; constructor?: string; left?: boolean }

export const TELEGRAM_GROUP_USAGE = [
  "Usage: log telegram group info --account <accountName> --chat <id|@username|title> [--json]",
  "       log telegram group leave --account <accountName> --chat <id|@username|title> [--approvedBy <who>] [--live] [--json]",
  "       log telegram group join --account <accountName> --chat <@username|t.me link|invite link> [--approvedBy <who>] [--live] [--json]",
  "A group, supergroup or channel on the direct-API engine (telegramClient speaking Telegram Web A's schema, no browser). info reads its title, description and member count (channels.getFullChannel or messages.getFullChat). leave walks out: channels.leaveChannel for a supergroup or channel, messages.deleteChatUser for the account itself in a basic group, then reads the chat back (channels.getChannels or messages.getChats) so Telegram's own answer confirms the account left. join enters a public group or channel by @username (channels.joinChannel) or a private one by its invite link (messages.importChatInvite).",
  "leave and join are a dry run unless --live, which needs --approvedBy (rule 8): the dry run finds the chat and says what would be sent. A title must match one chat, or it refuses with the candidates (rule 79). Each live run keeps its request, Telegram's answer and the read-back in the account's private state folder. Any refusal stops it and nothing is retried (rule 94).",
].join("\n");

export const TELEGRAM_GROUP_INPUT: CommandInput = {
  forms: [
    { words: ["info"], effect: "read", summary: "A Telegram group or channel's title, description and member count, sending nothing", positionals: [], flags: [ACCOUNT_FLAG, CHAT_FLAG, JSON_FLAG] },
    { words: ["leave"], effect: "write", liveEffect: "write", summary: "Leave a Telegram group or channel, confirmed by Telegram's own read-back; a dry run unless --live", positionals: [], flags: [ACCOUNT_FLAG, CHAT_FLAG, APPROVED_FLAG, LIVE_FLAG, JSON_FLAG] },
    { words: ["join"], effect: "write", liveEffect: "write", summary: "Join a Telegram group or channel by @username or invite link; a dry run unless --live", positionals: [], flags: [ACCOUNT_FLAG, CHAT_FLAG, APPROVED_FLAG, LIVE_FLAG, JSON_FLAG] },
  ],
};

const SUBS = ["info", "leave", "join"] as const;
type Sub = (typeof SUBS)[number];

function shown(chat: ChatRow): string {
  return `${chat.title} (${chat.id}, ${chat.kind}${chat.members ? `, ${chat.members} members` : ""})`;
}

export const telegramGroupCommand: Command = {
  usage: TELEGRAM_GROUP_USAGE,
  platform: "telegram",
  name: "group",
  effect: "write",
  input: TELEGRAM_GROUP_INPUT,
  summary: "Read, leave or join a Telegram group or channel, on the direct-API engine; leave and join are a dry run unless --live",
  args: "info|leave|join --account <a> --chat <id|@username|title|invite> [--approvedBy <who>] [--live] [--json]",
  async run(context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_GROUP_INPUT));
    if (!parsed.ok) return refuseInput("telegram group", parsed.error, TELEGRAM_GROUP_USAGE);
    const sub = parsed.positionals[0] as Sub | undefined;
    if (!sub || !SUBS.includes(sub) || parsed.positionals.length > 1) return refuseInput("telegram group", `expected info, leave or join, got ${parsed.positionals.join(" ") || "nothing"}`, TELEGRAM_GROUP_USAGE);
    const name = `telegram group ${sub}`;
    const json = parsed.flags["json"] === true;
    const live = parsed.flags["live"] === true;
    const approvedBy = textOf(parsed.flags, "approvedBy");
    const said = textOf(parsed.flags, "chat");
    if (!said) return refuseInput(name, "--chat can't be empty", TELEGRAM_GROUP_USAGE);
    if (live && !approvedBy) return refuse(name, "notApproved", "--live needs --approvedBy <who> (rule 8)");
    try {
      const opened = await openTelegram(context, name, String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      const account = opened.account;
      if (sub === "join" && !live) return { code: 0, stdout: `log ${name}: dry run: ${account.accountName} would join "${said}" (channels.joinChannel for an @username, messages.importChatInvite for an invite link). Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
      if (sub === "join") {
        context.err(`${account.accountName}: joining "${said}", approved by ${approvedBy}`);
        const run = await actOnEngine(() => opened.direct({ action: "join", chat: said, live: true, approvedBy }));
        if (json) return { code: run.answer.ok ? 0 : 1, stdout: engineJson(account, run.answer) };
        if (!run.answer.ok) return failedLine(name, account, run.answer);
        const answer = run.answer.answer as Answered;
        return { code: 0, stdout: `log ${name}: ${account.accountName} joined "${said}": Telegram answered ${run.answer.method} with ${answer.constructor ?? "?"}${answer.updates?.length ? ` (${answer.updates.join(", ")})` : ""}. Evidence: ${run.answer.evidence}` };
      }
      context.err(`${account.accountName}: finding "${said}" on the direct-API engine`);
      const looked = opened.direct({ action: "info", chat: said });
      if (!looked.answer.ok) return json ? { code: 1, stdout: engineJson(account, looked.answer) } : failedLine(name, account, looked.answer);
      const chat = looked.answer.chat as ChatRow;
      if (sub === "info") {
        if (json) return { code: 0, stdout: engineJson(account, looked.answer) };
        return { code: 0, stdout: [`log ${name}: ${shown(chat)}${chat.username ? ` @${chat.username}` : ""}${chat.left ? ", the account has left it" : ""}${chat.creator ? ", the account made it" : ""}`, ...(chat.about ? chat.about.split("\n").map((l) => `  ${l}`) : [])].join("\n") };
      }
      const method = chat.id.startsWith("channel:") ? "channels.leaveChannel" : "messages.deleteChatUser";
      if (!live) {
        if (json) return { code: 0, stdout: engineJson(account, looked.answer, { dryRun: true, method }) };
        return { code: 0, stdout: `log ${name}: dry run: ${account.accountName} would leave ${shown(chat)} with ${method}, then read it back to confirm. Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
      }
      context.err(`${account.accountName}: leaving ${shown(chat)} with ${method}, approved by ${approvedBy}`);
      const run = await actOnEngine(() => opened.direct({ action: "leave", chat: chat.id, expect: chat.id, live: true, approvedBy }));
      if (json) return { code: run.answer.ok ? 0 : 1, stdout: engineJson(account, run.answer) };
      if (!run.answer.ok) return failedLine(name, account, run.answer);
      const confirmed = run.answer.confirmed as Confirmed;
      if (run.answer.alreadyLeft) return { code: 0, stdout: `log ${name}: ${account.accountName} had already left ${shown(chat)}: Telegram's ${confirmed.method} lists it as left. Nothing was sent.` };
      const answer = run.answer.answer as Answered;
      return {
        code: 0,
        stdout: [
          `log ${name}: ${account.accountName} left ${shown(chat)}.`,
          `  Telegram answered ${run.answer.method} with ${answer.constructor ?? "?"}${answer.updates?.length ? ` (${answer.updates.join(", ")})` : ""}.`,
          `  Read back with ${confirmed.method}: ${confirmed.constructor}, left: ${confirmed.left}.`,
          `  Evidence: ${run.answer.evidence}`,
        ].join("\n"),
      };
    } catch (error) {
      return refuseError(name, error);
    }
  },
};
