import { ownOrAttach } from "../../inbox/relay/index.ts";
import { recordOpenPosition, recordTelegramPosition, rememberOwner, storeTelegramEvent, recordSizes, sizesWanted, telegramCatchUp } from "../../telegram/inbox/live/index.ts";
import type { TelegramEvent } from "../../telegram/inbox/live/index.ts";
import { ACCOUNT_FLAG as WATCH_ACCOUNT, engineJson, failedLine, openTelegram } from "./helpers.ts";
import { findTelegramAccount, recordTelegramSession, telegramGate } from "../../telegram/account/session/index.ts";
import type { PlatformAnswer } from "../../platformKit/session/index.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult, FlagSpec } from "../runner/types.ts";

const ACCOUNT_FLAG: FlagSpec = { name: "account", kind: "string", required: true, description: "The TELEGRAM socialAccount's accountName (its handle)" };

export const TELEGRAM_SESSION_USAGE = [
  "Usage: log telegram session check --account <accountName> [--json]",
  "       log telegram session signIn --account <accountName> [--phone +<country><number>] [--code <code>] [--password <password>] [--apply --approvedBy <who>] [--json]",
  "       log telegram session import --account <accountName> [--from <session.json>] [--json]",
  "       log telegram session info --account <accountName> [--json]",
  "Checks that Telegram still accepts the account's saved session, on the direct-API engine (telegramClient, no browser), or signs it in: --phone sends the code, --code signs in with it, --password finishes 2FA. Sign-in acts on Telegram, so it needs --apply and --approvedBy (rule 8).",
  "import takes an MTProto session saved by another client of the same account (the JSON holds authKey as hex, dcId, and optionally salt and timeOffset), stores it in the engine's session and checks it by connecting; info says what the engine holds without connecting.",
  "Telegram's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.",
].join("\n");

export const TELEGRAM_SESSION_INPUT: CommandInput = {
  forms: [
    {
      words: ["check"],
      summary: "Check that Telegram still accepts one account's saved session, sending nothing",
      positionals: [],
      flags: [ACCOUNT_FLAG, JSON_FLAG],
    },
    {
      words: ["signIn"],
      effect: "write",
      liveEffect: "write",
      summary: "Send a code, sign in with it, or finish 2FA for one account",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        { name: "phone", kind: "string", description: "The phone number, +<country><number>: sends the code" },
        { name: "code", kind: "string", description: "The code Telegram sent: signs in with it" },
        { name: "password", kind: "string", description: "The account's 2FA password, when Telegram asks for it" },
        { name: "apply", kind: "boolean", live: true, description: "Sign in (the owner's yes)" },
        { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --apply (rule 8)" },
        JSON_FLAG,
      ],
      groups: [{ rule: "atLeastOne", names: ["phone", "code", "password"], refusal: "inputInvalid" }],
    },
    {
      words: ["import"],
      effect: "write",
      summary: "Import an MTProto session another client of the same account saved, and check it by connecting",
      positionals: [],
      flags: [
        ACCOUNT_FLAG,
        { name: "from", kind: "string", description: "A session file: JSON with authKey (256-byte MTProto key as hex) and dcId, optionally salt and timeOffset; default the account's saved Telegram web session in the account store" },
        JSON_FLAG,
      ],
    },
    {
      words: ["info"],
      summary: "What session the engine holds for one account: its data centre and key id, never the key",
      positionals: [],
      flags: [ACCOUNT_FLAG, JSON_FLAG],
    },
  ],
};

function render(accountName: string, answer: PlatformAnswer): string {
  if (answer.ok) return `log telegram session check: ${accountName} is loggedIn${answer.screenName ? ` as ${answer.screenName}` : ""}, via the direct-API engine (telegramClient, no browser).`;
  return `log telegram session check: ${accountName}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}`;
}

function textFlag(flags: Record<string, unknown>, name: string): string {
  const value = flags[name];
  return typeof value === "string" ? value.trim() : "";
}

async function signIn(context: Parameters<Command["run"]>[0], flags: Record<string, unknown>): Promise<CommandResult> {
  const ref = textFlag(flags, "account");
  if (!ref) return { code: 1, stderr: `log telegram session signIn: --account is needed\n${TELEGRAM_SESSION_USAGE}` };
  const phone = textFlag(flags, "phone");
  const code = textFlag(flags, "code");
  const password = textFlag(flags, "password");
  const action = password ? "password" : code ? "signIn" : phone ? "sendCode" : null;
  if (!action) return refuse("telegram session signIn", "inputInvalid", "give --phone to send the code, --code to sign in, or --password to finish 2FA");
  if (flags["apply"] !== true) return refuse("telegram session signIn", "liveNotConfirmed", "sign-in acts on Telegram: add --apply --approvedBy <who> (rule 8)");
  const approvedBy = textFlag(flags, "approvedBy");
  if (!approvedBy) return refuse("telegram session signIn", "notApproved", "--apply needs --approvedBy <who>: run it only after the owner said yes (rule 8)");
  try {
    const account = await findTelegramAccount(context.accounts, ref);
    const gate = telegramGate(account);
    if (!gate.ok) return refuse("telegram session signIn", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
    if (!context.directTelegram) return { code: 1, stderr: "log telegram session signIn: the direct-API engine isn't wired in this context" };
    context.err(`${account.accountName}: ${action} on the direct-API engine (telegramClient)`);
    const run = context.directTelegram(account, { action, phone, code, password, live: true, approvedBy });
    if (run.answer.ok) for (const line of await recordTelegramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
    const exit = run.answer.ok ? 0 : 1;
    if (flags["json"]) return { code: exit, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ...run.answer }, null, 2) };
    if (run.answer.ok) return { code: 0, stdout: `log telegram session signIn: ${account.accountName} is loggedIn${run.answer.screenName ? ` as ${run.answer.screenName}` : ""}.` };
    return { code: 1, stdout: `log telegram session signIn: ${account.accountName}: ${run.answer.code}${run.answer.loginState ? ` (${run.answer.loginState})` : ""}: ${run.answer.detail ?? ""}` };
  } catch (error) {
    return refuseError("telegram session signIn", error);
  }
}

async function importSession(context: Parameters<Command["run"]>[0], flags: Record<string, unknown>): Promise<CommandResult> {
  const ref = textFlag(flags, "account");
  if (!ref) return { code: 1, stderr: `log telegram session import: --account is needed\n${TELEGRAM_SESSION_USAGE}` };
  const from = textFlag(flags, "from");
  try {
    const account = await findTelegramAccount(context.accounts, ref);
    const gate = telegramGate(account);
    if (!gate.ok) return refuse("telegram session import", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
    if (!context.directTelegram) return { code: 1, stderr: "log telegram session import: the direct-API engine isn't wired in this context" };
    context.err(`${account.accountName}: importing a session on the direct-API engine (telegramClient)`);
    const run = context.directTelegram(account, { action: "import", ...(from ? { from } : {}) });
    if (run.answer.ok) for (const line of await recordTelegramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
    const code = run.answer.ok ? 0 : 1;
    if (flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ...run.answer }, null, 2) };
    if (run.answer.ok) return { code: 0, stdout: `log telegram session import: ${account.accountName} is loggedIn${run.answer.screenName ? ` as ${run.answer.screenName}` : ""}, the session imported and accepted by Telegram.` };
    return { code: 1, stdout: `log telegram session import: ${account.accountName}: ${run.answer.code}${run.answer.loginState ? ` (${run.answer.loginState})` : ""}: ${run.answer.detail ?? ""}` };
  } catch (error) {
    return refuseError("telegram session import", error);
  }
}

async function infoSession(context: Parameters<Command["run"]>[0], flags: Record<string, unknown>): Promise<CommandResult> {
  const ref = textFlag(flags, "account");
  if (!ref) return { code: 1, stderr: `log telegram session info: --account is needed\n${TELEGRAM_SESSION_USAGE}` };
  try {
    const account = await findTelegramAccount(context.accounts, ref);
    if (!context.directTelegram) return { code: 1, stderr: "log telegram session info: the direct-API engine isn't wired in this context" };
    const run = context.directTelegram(account, { action: "sessionInfo" });
    const code = run.answer.ok ? 0 : 1;
    if (flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ...run.answer }, null, 2) };
    if (!run.answer.ok) return { code, stdout: `log telegram session info: ${account.accountName}: ${run.answer.code}: ${run.answer.detail ?? ""}` };
    return { code: 0, stdout: run.answer.saved ? `log telegram session info: ${account.accountName} has a session on DC ${run.answer.dcId}, key id ${run.answer.authKeyId} (${run.answer.sessionPath}).` : `log telegram session info: ${account.accountName} has no engine session yet (${run.answer.sessionPath}).` };
  } catch (error) {
    return refuseError("telegram session info", error);
  }
}

export const telegramSessionCommand: Command = {
  usage: TELEGRAM_SESSION_USAGE,
  platform: "telegram",
  name: "session",
  effect: "read",
  input: TELEGRAM_SESSION_INPUT,
  summary: "Check that Telegram still accepts an account's saved session, or sign it in, on the direct-API engine; the answer goes to the account's row",
  args: "check --account <a> [--json] | signIn --account <a> [--phone <p>] [--code <c>] [--password <p>] --apply --approvedBy <who> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_SESSION_INPUT));
    if (!parsed.ok) return { code: 1, stderr: `log telegram session: ${parsed.error}\n${TELEGRAM_SESSION_USAGE}` };
    const word = parsed.positionals[0];
    if (word === "signIn") return signIn(context, parsed.flags);
    if (word === "import") return importSession(context, parsed.flags);
    if (word === "info") return infoSession(context, parsed.flags);
    if (word !== "check" || parsed.positionals.length > 1) return { code: 1, stderr: `log telegram session: give check, signIn, import or info\n${TELEGRAM_SESSION_USAGE}` };
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, stderr: `log telegram session check: --account is needed\n${TELEGRAM_SESSION_USAGE}` };
    try {
      const account = await findTelegramAccount(context.accounts, ref);
      const gate = telegramGate(account);
      if (!gate.ok) return refuse("telegram session check", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!context.directTelegram) return { code: 1, stderr: "log telegram session check: the direct-API engine isn't wired in this context" };
      context.err(`${account.accountName}: session check on the direct-API engine (telegramClient)`);
      const run = context.directTelegram(account, { action: "ping" });
      for (const line of await recordTelegramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ...run.answer }, null, 2) };
      return { code, stdout: render(account.accountName, run.answer) };
    } catch (error) {
      return refuseError("telegram session check", error);
    }
  },
};

export { telegramChatsCommand, telegramReadCommand, TELEGRAM_CHATS_INPUT, TELEGRAM_CHATS_USAGE, TELEGRAM_READ_INPUT, TELEGRAM_READ_USAGE } from "./chats/index.ts";
export { telegramGroupCommand, TELEGRAM_GROUP_INPUT, TELEGRAM_GROUP_USAGE } from "./group/index.ts";
export { telegramApiCommand, TELEGRAM_API_INPUT, TELEGRAM_API_USAGE } from "./api/index.ts";
export { telegramSendCommand, telegramSendDeps, TELEGRAM_SEND_INPUT, TELEGRAM_SEND_USAGE } from "./send/index.ts";


export const TELEGRAM_WATCH_USAGE = [
  "Usage: log telegram watch --account <accountName> [--seconds <s>] [--inbox] [--json]",
  "Keeps the account's MTProto connection open on the direct-API engine (telegramClient speaking Telegram Web A's schema, no browser) and takes in each message as Telegram pushes it, nothing polled. The owner's own messages are always kept, so an @log he writes in any chat reaches a session like on every other platform. Other people's messages are taken in only in the chats the owner has written in during the last 14 days: there a DM, or a group message that mentions or replies to the account, goes to the inbox, and the rest is kept in log.db without waking anyone; every other chat is left alone. It is the account's one owner (rule 105): a second watch attaches to it instead of opening another connection.",
  "After a drop or a restart it catches up from its saved position with Telegram's own updates.getDifference, and reads each channel with a saved message after it (rule 123). --seconds stops after that long (at least 5); otherwise it runs until stopped. Sends nothing.",
].join("\n");

export const TELEGRAM_WATCH_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Take a Telegram account's messages in as Telegram pushes them, on its one connection, sending nothing",
      positionals: [],
      flags: [
        WATCH_ACCOUNT,
        { name: "seconds", kind: "number", min: 0, refusal: "secondsInvalid", description: "Stop after this many seconds (at least 5); default: until stopped" },
        { name: "inbox", kind: "boolean", description: "Hand each DM, mention or reply from someone else to the inbox hook" },
        JSON_FLAG,
      ],
    },
  ],
};

export function telegramWatchLine(event: Record<string, unknown>): string {
  if (event.type === "message") return `${event.at ?? ""} ${event.title ?? event.chat} · ${event.fromMe ? "me" : String(event.from ?? "?")}${event.mentioned ? " (mentions you)" : ""}: ${String(event.text ?? "").replace(/\s+/g, " ").slice(0, 400)}`;
  return `${String(event.type)}${event.reason ? `: ${String(event.reason)}` : ""}`;
}

export const telegramWatchCommand: Command = {
  usage: TELEGRAM_WATCH_USAGE,
  platform: "telegram",
  name: "watch",
  longRunning: true,
  effect: "read",
  input: TELEGRAM_WATCH_INPUT,
  summary: "Take a Telegram account's messages in as Telegram pushes them, on its one connection, catching up after a drop; sending nothing",
  args: "--account <a> [--seconds <s>] [--inbox] [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(TELEGRAM_WATCH_INPUT));
    if (!parsed.ok) return refuseInput("telegram watch", parsed.error, TELEGRAM_WATCH_USAGE);
    if (parsed.positionals.length) return refuseInput("telegram watch", "takes no words, only flags", TELEGRAM_WATCH_USAGE);
    const seconds = numberOf(parsed, "seconds") ?? 0;
    if (seconds !== 0 && seconds < 5) return refuse("telegram watch", "secondsInvalid", "--seconds must be at least 5");
    try {
      const opened = await openTelegram(context, "telegram watch", String(parsed.flags["account"]));
      if (!opened.ok) return opened.result;
      const account = opened.account;
      const live = context.directTelegramLive;
      if (!live) return { code: 1, error: "commandFailed", stderr: "log telegram watch: the direct-API engine isn't wired in this context" };
      const json = parsed.flags["json"] === true;
      let heard = 0;
      const owned = await ownOrAttach("telegram", account.accountName, {
        inbox: parsed.flags["inbox"] === true,
        seconds,
        onAttached: (event) => context.err(event.type === "relayJoined" ? `${account.accountName}: attached to the one Telegram connection already open (${String(event.subscribers)} subscriber(s)), nothing new opened` : json ? JSON.stringify(event) : telegramWatchLine(event)),
        run: (emit) => {
          context.err(`${account.accountName}: the one owner of Telegram's connection through telegramClient${seconds ? `, for ${seconds} s` : ", until stopped"}; the owner's own messages go to log.db for @log; DMs, mentions and replies go to the inbox from any chat; in the chats he wrote in during the last 14 days, so do small groups and messages naming him, and the rest goes to log.db`);
          return live(account, { action: "watch", seconds, sizesWanted: sizesWanted(account.accountName, context.now?.() ?? new Date()) }, (raw) => {
            const event = raw as unknown as TelegramEvent;
            const now = context.now?.() ?? new Date();
            if (event.type === "sizes") return recordSizes(account.accountName, event.sizes ?? {}, now);
            emit(raw);
            recordOpenPosition(account.accountName, event, now);
            rememberOwner(account.accountName, event, now);
            const stored = storeTelegramEvent(account.accountName, event, now);
            recordTelegramPosition(account.accountName, event, now);
            if (stored === "pushed" || stored === "own") heard++;
            if (stored !== "kept") context.err(json ? JSON.stringify(raw) : telegramWatchLine(raw));
          });
        },
        log: (line) => context.err(line),
        catchUp: (gap) => telegramCatchUp(account, gap, context.directTelegram!, context.now?.() ?? new Date()),
      });
      if ("refused" in owned) return refuse("telegram watch", "watcherAlreadyRunning", owned.refused);
      if (!owned.owner) return { code: owned.attached.ok ? 0 : 1, stdout: `log telegram watch: ${account.accountName}: attached to the one owner, ${owned.attached.events} event(s) received; ${owned.attached.reason}` };
      const run = owned.result;
      if (json) return { code: run.answer.ok ? 0 : 1, stdout: engineJson(account, run.answer) };
      if (!run.answer.ok) return failedLine("telegram watch", account, run.answer);
      return { code: 0, stdout: `log telegram watch: ${account.accountName}: ${heard} message(s) for the inbox or from the owner in ${run.answer.watchedSeconds ?? seconds} s, nothing polled.` };
    } catch (error) {
      return refuseError("telegram watch", error);
    }
  },
};
