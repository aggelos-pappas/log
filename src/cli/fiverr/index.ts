import { findFiverrAccount, recordFiverrSession, fiverrGate } from "../../fiverr/account/session/index.ts";
import type { PlatformAnswer } from "../../platformKit/session/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export const FIVERR_SESSION_USAGE = [
  "Usage: log fiverr session check --account <accountName> [--json]",
  "Checks that Fiverr still accepts the account's saved session, on the direct-API engine (no client vendored yet, no browser). Sends nothing.",
  "Fiverr's own answer decides. The result goes to socialAccounts.sessionState, and refreshed cookies are merged back into the row.",
].join("\n");

export const FIVERR_SESSION_INPUT: CommandInput = {
  forms: [
    {
      words: ["check"],
      summary: "Check that Fiverr still accepts one account's saved session, sending nothing",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The FIVERR socialAccount's accountName (its handle)" },
        JSON_FLAG,
      ],
    },
  ],
};

function render(accountName: string, answer: PlatformAnswer): string {
  if (answer.ok) return `log fiverr session check: ${accountName} is loggedIn${answer.screenName ? ` as ${answer.screenName}` : ""}, via the direct-API engine (no client vendored yet, no browser).`;
  return `log fiverr session check: ${accountName}: ${answer.code}${answer.loginState ? ` (${answer.loginState})` : ""}: ${answer.detail ?? ""}`;
}

export const fiverrSessionCommand: Command = {
  usage: FIVERR_SESSION_USAGE,
  platform: "fiverr",
  name: "session",
  effect: "read",
  input: FIVERR_SESSION_INPUT,
  summary: "Check that Fiverr still accepts an account's saved session, on the direct-API engine, sending nothing; the answer goes to the account's row",
  args: "check --account <a> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(FIVERR_SESSION_INPUT));
    if (!parsed.ok) return { code: 1, stderr: `log fiverr session: ${parsed.error}\n${FIVERR_SESSION_USAGE}` };
    if (parsed.positionals[0] !== "check" || parsed.positionals.length > 1) return { code: 1, stderr: `log fiverr session: give check\n${FIVERR_SESSION_USAGE}` };
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, stderr: `log fiverr session check: --account is needed\n${FIVERR_SESSION_USAGE}` };
    try {
      const account = await findFiverrAccount(context.accounts, ref);
      const gate = fiverrGate(account);
      if (!gate.ok) return refuse("fiverr session check", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
      if (!context.directFiverr) return { code: 1, stderr: "log fiverr session check: the direct-API engine isn't wired in this context" };
      context.err(`${account.accountName}: session check on the direct-API engine (no client vendored yet)`);
      const run = context.directFiverr(account, { action: "ping" });
      for (const line of await recordFiverrSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
      const code = run.answer.ok ? 0 : 1;
      if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ engine: "directApi", platform: "fiverr", account: account.accountName, ...run.answer }, null, 2) };
      return { code, stdout: render(account.accountName, run.answer) };
    } catch (error) {
      return refuseError("fiverr session check", error);
    }
  },
};
