import { platformWatchCommand } from "../platformWatch/index.ts";
import { findGmailAccount, recordGmailSession, gmailGate } from "../../gmail/account/session/index.ts";
import type { PlatformAnswer } from "../../platformKit/session/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export const GMAIL_SESSION_USAGE = [
  "Usage: log gmail session check --account <accountName> [--json]",
  "Checks that Gmail still accepts the account's saved session, on the direct-API engine (vendor/workingGmail, no browser). Sends nothing.",
  "Gmail's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.",
].join("\n");

export const GMAIL_SESSION_INPUT: CommandInput = {
  forms: [
    {
      words: ["check"],
      summary: "Check that Gmail still accepts one account's saved session, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The GMAIL socialAccount's accountName (its handle)" },
        JSON_FLAG,
      ],
    },
  ],
};

function render(accountName: string, answer: PlatformAnswer): string {
  if (answer.ok) return `log gmail session check: ${accountName} is loggedIn${answer.screenName ? ` as ${answer.screenName}` : ""}, via the direct-API engine (vendor/workingGmail, no browser).`;
  return `log gmail session check: ${accountName}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}`;
}

export const gmailSessionCommand: Command = {
  usage: GMAIL_SESSION_USAGE,
  platform: "gmail",
  name: "session",
  effect: "read",
  input: GMAIL_SESSION_INPUT,
  summary: "Check that Gmail still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row",
  args: "check --account <a> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(GMAIL_SESSION_INPUT));
    if (!parsed.ok) return { code: 1, stderr: `log gmail session: ${parsed.error}\n${GMAIL_SESSION_USAGE}` };
    if (parsed.positionals[0] !== "check" || parsed.positionals.length > 1) return { code: 1, stderr: `log gmail session: give check\n${GMAIL_SESSION_USAGE}` };
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, stderr: `log gmail session check: --account is needed\n${GMAIL_SESSION_USAGE}` };
    try {
      const account = await findGmailAccount(context.accounts, ref);
      const gate = gmailGate(account);
      if (!gate.ok) return refuse("gmail session check", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!context.directGmail) return { code: 1, stderr: "log gmail session check: the direct-API engine isn't wired in this context" };
      context.err(`${account.accountName}: session check on the direct-API engine (vendor/workingGmail)`);
      const run = context.directGmail(account, { action: "ping" });
      for (const line of await recordGmailSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "gmail", account: account.accountName, ...run.answer }, null, 2) };
      return { code, stdout: render(account.accountName, run.answer) };
    } catch (error) {
      return refuseError("gmail session check", error);
    }
  },
};

export { gmailChangeCommand, gmailListCommand, gmailReadCommand, gmailReplyCommand, gmailSendCommand } from "./helpers/index.ts";

export const gmailWatchCommand: Command = platformWatchCommand({
  platform: "gmail",
  label: "Gmail",
  how: "it asks Gmail for what is new every 5 minutes, through the account's governor, marking nothing read. Email from a person goes to the inbox; promotions, social, forums, updates and automated senders are kept in log.db without waking anyone.",
  find: findGmailAccount,
  gate: gmailGate,
  record: recordGmailSession,
  read: (context) => context.directGmail,
  live: (context) => context.directGmailLive,
});
