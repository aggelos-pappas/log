import { actOnEngine } from "../../../platformKit/action/index.ts";
import { TELEGRAM_ACTIONS, WEB_A_LAYER, WRITE_REFUSED, isReadMethod, methodUse, webAMethods } from "../../../telegram/api/methods/index.ts";
import type { MethodUse } from "../../../telegram/api/methods/index.ts";
import { parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult } from "../../runner/types.ts";
import { ACCOUNT_FLAG, APPROVED_FLAG, JSON_FLAG, LIVE_FLAG, engineJson, failedLine, openTelegram, textOf } from "../helpers.ts";

export const TELEGRAM_API_USAGE = [
  "Usage: log telegram api methods [--search <text>] [--json]",
  "       log telegram api call --account <accountName> --method <name> [--params <json>] [--approvedBy <who>] [--live] [--json]",
  `Every method in Telegram Web A's schema (vendor/telegramWebA/api.tl, layer ${WEB_A_LAYER}) is mapped to log: methods lists each with its id and what calls it, the log command built on it, api call for a read, or api call --live for one that acts. It reads the vendored schema and contacts nothing.`,
  "call sends one method through the account's own session and governor on the direct-API engine. A read (get…, search…, check…, resolve…) runs straight away; a method that acts is a dry run unless --live, which needs --approvedBy (rule 8) and counts as a write. Methods that touch the account itself (sign out, delete the account, change the password or phone) or delete for good are refused. --params is the method's fields as JSON; a peer is written {\"$peer\": \"channel:123\"}, a channel {\"$channel\": \"channel:123\"} and a user {\"$user\": \"user:123\"} (\"self\" for the account), with ids from log telegram chats. random_id is filled in when it is left out (one per message for a list of ids). What comes back has phone numbers and access hashes taken out.",
].join("\n");

export const TELEGRAM_API_INPUT: CommandInput = {
  forms: [
    {
      words: ["methods"],
      effect: "read",
      summary: "Every Telegram Web A method with its id and the log command or call that runs it, contacting nothing",
      positionals: [],
      flags: [{ name: "search", kind: "string", description: "Only methods whose name holds this text" }, JSON_FLAG],
    },
    {
      words: ["call"],
      effect: "read",
      liveEffect: "write",
      summary: "Send one Telegram Web A method through the account's session and governor; a method that acts is a dry run unless --live",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        { name: "method", kind: "string", required: true, description: "The method's name as api.tl spells it, e.g. channels.getParticipants" },
        { name: "params", kind: "string", description: "The method's fields as a JSON object; peers as {\"$peer\": \"channel:123\"}" },
        APPROVED_FLAG,
        LIVE_FLAG,
        JSON_FLAG,
      ],
    },
  ],
};

function useLine(use: MethodUse): string {
  if (use.kind === "action") return use.action.command;
  if (use.kind === "apiCall") return "log telegram api call";
  if (use.kind === "apiCallLive") return "log telegram api call --live";
  return "refused";
}

function methods(search: string, json: boolean): CommandResult {
  const all = webAMethods().filter((m) => !search || m.name.toLowerCase().includes(search.toLowerCase()));
  const rows = all.map((m) => ({ ...m, use: useLine(methodUse(m.name)) }));
  if (json) return { code: 0, stdout: JSON.stringify({ platform: "telegram", schema: "vendor/telegramWebA/api.tl", layer: WEB_A_LAYER, actions: TELEGRAM_ACTIONS, methods: rows }, null, 2) };
  const counts = { action: 0, read: 0, live: 0, refused: 0 };
  for (const m of all) {
    const use = methodUse(m.name).kind;
    if (use === "action") counts.action += 1;
    else if (use === "apiCall") counts.read += 1;
    else if (use === "apiCallLive") counts.live += 1;
    else counts.refused += 1;
  }
  return {
    code: 0,
    stdout: [
      `log telegram api methods: ${all.length} method(s) in Telegram Web A's schema (layer ${WEB_A_LAYER})${search ? ` holding "${search}"` : ""}: ${counts.action} behind a log command, ${counts.read} reads through api call, ${counts.live} that act through api call --live, ${counts.refused} refused`,
      ...rows.map((m) => `  ${m.name.padEnd(44)} #${m.id.padEnd(8)} ${m.use}`),
    ].join("\n"),
  };
}

export const telegramApiCommand: Command = {
  usage: TELEGRAM_API_USAGE,
  platform: "telegram",
  name: "api",
  effect: "read",
  input: TELEGRAM_API_INPUT,
  summary: "Every Telegram Web A method mapped to log, and one sent through the account's session and governor",
  args: "methods [--search <text>] | call --account <a> --method <name> [--params <json>] [--approvedBy <who>] [--live] [--json]",
  async run(context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_API_INPUT));
    if (!parsed.ok) return refuseInput("telegram api", parsed.error, TELEGRAM_API_USAGE);
    const sub = parsed.positionals[0];
    const json = parsed.flags["json"] === true;
    if (sub === "methods" && parsed.positionals.length === 1) return methods(textOf(parsed.flags, "search"), json);
    if (sub !== "call" || parsed.positionals.length > 1) return refuseInput("telegram api", `expected methods or call, got ${parsed.positionals.join(" ") || "nothing"}`, TELEGRAM_API_USAGE);
    const method = textOf(parsed.flags, "method");
    const params = textOf(parsed.flags, "params") || "{}";
    const live = parsed.flags["live"] === true;
    const approvedBy = textOf(parsed.flags, "approvedBy");
    const known = webAMethods().find((m) => m.name === method);
    if (!known) return refuseInput("telegram api call", `${method || "no method"} is not in Telegram Web A's schema: log telegram api methods --search <text> finds its name`, TELEGRAM_API_USAGE);
    if (WRITE_REFUSED.has(method)) return refuse("telegram api call", "inputInvalid", `${method} touches the account itself or deletes for good: log does not call it`);
    try {
      JSON.parse(params);
    } catch (error) {
      return refuseInput("telegram api call", `--params is not JSON: ${(error as Error).message}`, TELEGRAM_API_USAGE);
    }
    const read = isReadMethod(method);
    if (!read && live && !approvedBy) return refuse("telegram api call", "notApproved", "--live needs --approvedBy <who> (rule 8)");
    if (!read && !live) return { code: 0, stdout: `log telegram api call: dry run: ${method} (#${known.id}, answers ${known.result}) acts on Telegram, with the fields ${known.params.join(", ") || "none"}; given ${params}. Nothing was sent. --live --approvedBy <who> sends it (rule 8).` };
    try {
      const opened = await openTelegram(context, "telegram api call", String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      context.err(`${opened.account.accountName}: ${method} on the direct-API engine${read ? "" : `, approved by ${approvedBy}`}`);
      const run = read ? opened.direct({ action: "apiRead", method, params }) : await actOnEngine(() => opened.direct({ action: "apiWrite", method, params, live: true, approvedBy }));
      if (json) return { code: run.answer.ok ? 0 : 1, stdout: engineJson(opened.account, run.answer) };
      if (!run.answer.ok) return failedLine("telegram api call", opened.account, run.answer);
      return { code: 0, stdout: [`log telegram api call: ${method} answered:`, JSON.stringify(run.answer.result, null, 1), ...(run.answer.evidence ? [`Evidence: ${run.answer.evidence}`] : [])].join("\n") };
    } catch (error) {
      return refuseError("telegram api call", error);
    }
  },
};
