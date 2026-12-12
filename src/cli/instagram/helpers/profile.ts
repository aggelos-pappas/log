import { isErrorCode } from "../../../errors/catalog/index.ts";
import { findInstagramAccount, recordInstagramSession, instagramGate } from "../../../instagram/account/session/index.ts";
import { JSON_FLAG, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandContext, CommandInput, CommandResult } from "../../runner/types.ts";

export const PROFILE_NAME_MAX = 30;
export const PROFILE_BIO_MAX = 150;
export const PROFILE_USERNAME = /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/;
const PROFILE_FIELDS = ["name", "bio", "link", "username"] as const;

export const INSTAGRAM_PROFILE_USAGE = [
  "Usage: log instagram profile show --account <accountName> [--json]",
  '       log instagram profile edit --account <accountName> [--name "<name>"] [--bio "<bio>"] [--link <url>] [--username <handle>] [--approvedBy <who>] [--live] [--json]',
  "show reads the account's own profile on the direct-API engine, the way Instagram's Edit profile page does (web_form_data, the account's web session; no browser): username, name, bio, link, shown in suggestions, professional. Nothing is changed.",
  "edit sends Instagram's own web profile save (POST /api/v1/web/accounts/edit/, recorded from the Edit profile page's Submit: the full form with the page's fb_dtsg, the fields not given kept as they are), then reads the profile again: Instagram's own answer must show every new value, or the run says which did not take (rule 73). A dry run unless --live, which needs --approvedBy (rule 8). The values before and after are printed, so a change can be put back.",
  "The name takes at most 30 characters, the bio 150, the username 1-30 letters, digits, dots and underscores (no leading, trailing or double dot); the link must be an http(s) URL, or \"\" to clear it.",
].join("\n");

export const INSTAGRAM_PROFILE_INPUT: CommandInput = {
  forms: [
    {
      words: ["show"],
      effect: "read",
      summary: "Read the Instagram account's own profile: username, name, bio, link",
      positionals: [],
      flags: [{ name: "account", kind: "string", required: true, description: "The INSTAGRAM account's accountName" }, JSON_FLAG],
    },
    {
      words: ["edit"],
      effect: "write",
      summary: "Change the Instagram account's name, bio, link or username through its web session; a dry run unless --live",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The INSTAGRAM account's accountName" },
        { name: "name", kind: "string", description: "The new display name, at most 30 characters" },
        { name: "bio", kind: "string", description: "The new bio, at most 150 characters" },
        { name: "link", kind: "string", description: "The new link in the bio (an http(s) URL), or \"\" to clear it" },
        { name: "username", kind: "string", description: "The new username (handle)" },
        { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" },
        { name: "live", kind: "boolean", live: true, description: "Change it on Instagram, only when the owner asked (rule 8)" },
        JSON_FLAG,
      ],
    },
  ],
};

export function profileProblem(changes: Record<string, string>): string | null {
  if (changes["name"] !== undefined && [...changes["name"]].length > PROFILE_NAME_MAX) return `the name is ${[...changes["name"]].length} characters; Instagram takes at most ${PROFILE_NAME_MAX}`;
  if (changes["bio"] !== undefined && [...changes["bio"]].length > PROFILE_BIO_MAX) return `the bio is ${[...changes["bio"]].length} characters; Instagram takes at most ${PROFILE_BIO_MAX}`;
  if (changes["username"] !== undefined && !PROFILE_USERNAME.test(changes["username"])) return `${changes["username"]} isn't an Instagram username: 1-30 letters, digits, dots and underscores, no leading, trailing or double dot`;
  if (changes["link"] !== undefined && changes["link"] !== "" && !/^https?:\/\/\S+$/i.test(changes["link"])) return `${changes["link"]} isn't an http(s) URL`;
  return null;
}

function profileLines(p: Record<string, unknown>): string {
  return [`  username: ${p["username"]}`, `  name: ${p["name"]}`, `  bio: ${JSON.stringify(p["bio"] ?? "")}`, `  link: ${p["link"] || "(none)"}`, `  shown in suggestions: ${p["suggested"]}, professional: ${p["business"]}`].join("\n");
}

async function showProfile(context: CommandContext, ref: string, json: boolean): Promise<CommandResult> {
  const account = await findInstagramAccount(context.accounts, ref);
  const gate = instagramGate(account);
  if (!gate.ok) return refuse("instagram profile", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
  if (!context.directInstagram) return { code: 1, error: "commandFailed", stderr: "log instagram profile: the direct-API engine isn't wired in this context" };
  const run = context.directInstagram(account, { action: "profileShow" });
  for (const line of await recordInstagramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
  const answer = run.answer;
  if (!answer.ok) return { code: 1, error: isErrorCode(answer.code) ? answer.code : "profileRefused", stderr: `log instagram profile: ${account.accountName}: ${answer.code}: ${answer.detail ?? ""}` };
  const p = (answer["profile"] ?? {}) as Record<string, unknown>;
  if (json) return { code: 0, stdout: JSON.stringify({ engine: "directApi", platform: "instagram", account: account.accountName, profile: p }, null, 2) };
  return { code: 0, stdout: `log instagram profile: ${account.accountName}, from Instagram's own answer:\n${profileLines(p)}` };
}

async function editProfile(context: CommandContext, ref: string, flags: Record<string, string | true>): Promise<CommandResult> {
  const changes: Record<string, string> = {};
  for (const f of PROFILE_FIELDS) if (typeof flags[f] === "string") changes[f] = flags[f] as string;
  if (!Object.keys(changes).length) return refuse("instagram profile", "profileInvalid", "edit needs at least one of --name, --bio, --link or --username");
  const problem = profileProblem(changes);
  if (problem) return refuse("instagram profile", "profileInvalid", problem);
  const live = flags["live"] === true;
  const approvedBy = typeof flags["approvedBy"] === "string" ? flags["approvedBy"].trim() : "";
  if (live && !approvedBy) return refuse("instagram profile", "notApproved", "--live needs --approvedBy <who> (rule 8)");
  const account = await findInstagramAccount(context.accounts, ref);
  const gate = instagramGate(account);
  if (!gate.ok) return refuse("instagram profile", gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail);
  const what = Object.entries(changes).map(([k, v]) => `${k} ${JSON.stringify(v)}`).join(", ");
  if (!live) return { code: 0, stdout: flags["json"] ? JSON.stringify({ engine: "directApi", platform: "instagram", account: account.accountName, dryRun: true, changes }, null, 2) : `log instagram profile: dry run: ${account.accountName} would set ${what}. Nothing was sent. --live --approvedBy <who> does it (rule 8).` };
  if (!context.directInstagram) return { code: 1, error: "commandFailed", stderr: "log instagram profile: the direct-API engine isn't wired in this context" };
  context.err(`${account.accountName}: setting ${what} through Instagram's web profile save, no browser (approved by ${approvedBy})`);
  const run = context.directInstagram(account, { action: "profile", live: true, approvedBy, ...changes });
  for (const line of await recordInstagramSession(context.accounts, account, run, context.now?.() ?? new Date())) context.err(line);
  const answer = run.answer;
  const before = (answer["before"] ?? null) as Record<string, unknown> | null;
  const after = (answer["after"] ?? null) as Record<string, unknown> | null;
  if (!answer.ok) return { code: 1, error: isErrorCode(answer.code) ? answer.code : "profileRefused", stderr: `log instagram profile: ${account.accountName}: ${answer.code}: ${answer.detail ?? ""}${before ? `\nbefore:\n${profileLines(before)}` : ""}${after ? `\nafter:\n${profileLines(after)}` : ""}\nNothing is retried (rule 94).` };
  if (flags["json"]) return { code: 0, stdout: JSON.stringify({ engine: "directApi", platform: "instagram", account: account.accountName, changed: answer["changed"], before, after }, null, 2) };
  return { code: 0, stdout: `log instagram profile: ${account.accountName}: changed ${(answer["changed"] as string[]).join(", ")}, and Instagram's own answer shows it.\nbefore:\n${profileLines(before ?? {})}\nafter:\n${profileLines(after ?? {})}` };
}

export const instagramProfileCommand: Command = {
  usage: INSTAGRAM_PROFILE_USAGE,
  platform: "instagram",
  name: "profile",
  effect: "write",
  input: INSTAGRAM_PROFILE_INPUT,
  summary: "Read the Instagram account's profile, or change its name, bio, link or username through its web session; edit is a dry run unless --live",
  args: 'show|edit --account <a> [--name "<name>"] [--bio "<bio>"] [--link <url>] [--username <handle>] [--approvedBy <who>] [--live] [--json]',
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(INSTAGRAM_PROFILE_INPUT));
    if (!parsed.ok) return refuseInput("instagram profile", parsed.error, INSTAGRAM_PROFILE_USAGE);
    const [word, ...rest] = parsed.positionals;
    if (rest.length || (word !== "show" && word !== "edit")) return { code: 1, error: "inputInvalid", stderr: `log instagram profile: show or edit\n${INSTAGRAM_PROFILE_USAGE}` };
    const ref = parsed.flags["account"];
    if (typeof ref !== "string") return { code: 1, error: "inputInvalid", stderr: `log instagram profile: --account is needed\n${INSTAGRAM_PROFILE_USAGE}` };
    try {
      return word === "show" ? await showProfile(context, ref, parsed.flags["json"] === true) : await editProfile(context, ref, parsed.flags);
    } catch (error) {
      return refuseError("instagram profile", error);
    }
  },
};
