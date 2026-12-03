import { cancel, confirm, intro, isCancel, outro } from "@clack/prompts";
import { parseCopiedRequest } from "../../../linkedin/account/browser/index.ts";
import { toFacebookAccount } from "../../../platformKit/socialAccount/index.ts";
import type { SocialAccountRow } from "../../../platformKit/socialAccount/index.ts";
import { findYoutubeAccount } from "../../../youtube/account/session/index.ts";
import type { PlatformAccount } from "../../../platformKit/session/index.ts";
import { AccountStoreError } from "../../../accounts/store/index.ts";
import { shouldPrompt } from "../../launch/helpers/index.ts";
import type { LaunchTTY } from "../../launch/helpers/index.ts";
import { systemClipboard } from "../../linkedin/helpers/cookies.ts";
import { parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../../runner/helpers/index.ts";
import type { Command, CommandInput } from "../../runner/types.ts";

export const YOUTUBE_AUTH_COOKIES = ["SAPISID", "__Secure-1PAPISID", "__Secure-3PAPISID", "SID", "HSID", "SSID", "APISID", "LOGIN_INFO"] as const;

export const YOUTUBE_COOKIES_USAGE = [
  "Usage: log youtube cookies save --account <accountName> [--name <label>]",
  "Saves a YouTube account's session to the account store: every cookie of one studio.youtube.com request copied as cURL from Chrome's DevTools, read off the clipboard after a Clack prompt, never passed as a flag or printed. The clipboard is cleared after it is read.",
  "They are checked first: the direct-API engine reads studio.youtube.com/ and creator/get_creator_channels with them (signed with SAPISIDHASH), and only cookies YouTube accepts are saved, with the channel they open. An account the store doesn't have yet gets a new YOUTUBE socialAccounts row (rule 13); one it has gets its cookies replaced. log sessions signIn --platform youtube --route cookies runs the same prompt.",
].join("\n");

interface CookiePrompts {
  intro(title: string): void;
  outro(message?: string): void;
  cancel(message?: string): void;
  confirm(option: Parameters<typeof confirm>[0]): Promise<unknown>;
}

export const youtubeCookiesDeps: { prompts: CookiePrompts; tty: () => LaunchTTY; clipboard: { read(): string; clear(): void } } = {
  prompts: { intro, outro, cancel, confirm: confirm as CookiePrompts["confirm"] },
  tty: () => ({ stdinTTY: process.stdin?.isTTY, stdoutTTY: process.stdout?.isTTY }),
  clipboard: systemClipboard,
};

export const YOUTUBE_COOKIES_INPUT: CommandInput = {
  forms: [
    {
      words: ["save"],
      summary: "Save a YouTube account's cookies from a studio.youtube.com request copied as cURL, checked against YouTube Studio first",
      positionals: [],
      flags: [
        { name: "account", kind: "string", required: true, description: "The account's accountName in the account store" },
        { name: "name", kind: "string", description: "The row's name for a new account (default: the accountName)" },
      ],
    },
  ],
};

export function missingYoutubeCookies(cookies: Record<string, string>): string[] {
  return YOUTUBE_AUTH_COOKIES.filter((name) => !cookies[name]);
}

async function existing(context: Parameters<Command["run"]>[0], name: string): Promise<PlatformAccount | null> {
  try {
    return await findYoutubeAccount(context.accounts, name);
  } catch (error) {
    if (error instanceof AccountStoreError && error.code === "accountNotFound" && !/ are called /.test(error.message)) return null;
    throw error;
  }
}

export const youtubeCookiesCommand: Command = {
  usage: YOUTUBE_COOKIES_USAGE,
  platform: "youtube",
  name: "cookies",
  terminalOnly: "reads a studio.youtube.com request copied as cURL off the clipboard after a Clack prompt and checks it with YouTube Studio before saving. Run `log youtube cookies save --account <accountName>` in a terminal.",
  effect: "write",
  summary: "Add or refresh a YouTube account: every cookie from a studio.youtube.com request copied as cURL, checked against YouTube Studio",
  input: YOUTUBE_COOKIES_INPUT,
  args: "save --account <accountName> [--name <label>]",
  async run(context, argv) {
    if (argv[0] !== "save") return refuseInput("youtube cookies", "save is the only subcommand", YOUTUBE_COOKIES_USAGE);
    const parsed = parseArgs(argv.slice(1), parserSpecOf({ forms: [{ ...YOUTUBE_COOKIES_INPUT.forms[0]!, words: [] }] }));
    if (!parsed.ok) return refuseInput("youtube cookies", parsed.error, YOUTUBE_COOKIES_USAGE);
    const name = typeof parsed.flags["account"] === "string" ? parsed.flags["account"].trim() : "";
    if (!/^[A-Za-z0-9._-]{2,100}$/.test(name)) return { code: 1, error: "inputInvalid", stderr: `log youtube cookies save: --account must be a plain account name\n${YOUTUBE_COOKIES_USAGE}` };
    if (!context.directYoutube) return refuse("youtube cookies save", "engineNotBuilt", "the direct-API engine isn't wired in this context");
    if (!shouldPrompt(false, youtubeCookiesDeps.tty())) return refuseInput("youtube cookies save", "the copied request is read after a Clack prompt, so it needs an interactive terminal: run it there (cookies are never passed as flags)");
    const prompts = youtubeCookiesDeps.prompts;
    try {
      const found = await existing(context, name);
      prompts.intro(`log youtube cookies save — ${name}${found ? " (already in the account store: its cookies are replaced)" : " (new in the account store)"}`);
      const ready = await prompts.confirm({ message: "In Chrome signed in to studio.youtube.com: DevTools, Network, right-click any studio.youtube.com request, Copy, Copy as cURL. Copied it?" });
      if (isCancel(ready) || ready !== true) {
        prompts.cancel("Nothing saved.");
        return refuseInput("youtube cookies save", "cancelled, nothing saved");
      }
      const request = parseCopiedRequest(youtubeCookiesDeps.clipboard.read());
      youtubeCookiesDeps.clipboard.clear();
      if (!request || !/^https:\/\/studio\.youtube\.com\//i.test(request.url ?? "")) {
        prompts.cancel("The clipboard doesn't hold a studio.youtube.com request copied as cURL. Nothing saved.");
        return refuse("youtube cookies save", "youtubeRequestUnusable", "the clipboard doesn't hold a studio.youtube.com request copied as cURL");
      }
      const missing = missingYoutubeCookies(request.cookies);
      if (missing.length) {
        prompts.cancel(`The copied request has no ${missing.join(", ")}. Nothing saved.`);
        return refuse("youtube cookies save", "youtubeRequestUnusable", `the copied request has no ${missing.join(", ")}`);
      }
      const probe = toFacebookAccount({ id: found?.id ?? "new", accountName: name, name, platform: "YOUTUBE", cookies: request.cookies } as SocialAccountRow);
      context.err(`${name}: checking the cookies with YouTube Studio on the direct-API engine before saving`);
      const run = context.directYoutube(probe, { action: "ping" });
      if (!run.answer.ok || run.answer.loginState !== "loggedIn") {
        prompts.cancel("YouTube Studio didn't accept those cookies. Nothing saved.");
        return refuse("youtube cookies save", "youtubeCookiesRefused", `${run.answer.code ?? "notLoggedIn"}${run.answer.loginState ? ` (${run.answer.loginState})` : ""}${run.answer.detail ? `: ${run.answer.detail}` : ""}`);
      }
      const channel = `${String(run.answer["channelTitle"] ?? run.answer.screenName ?? "?")} (${String(run.answer["channelId"] ?? "?")})`;
      const now = context.now?.() ?? new Date();
      const fields = { cookies: { ...request.cookies, ...(run.refreshed ?? {}) }, sessionState: "loggedIn", sessionCheckedAt: now.toISOString() };
      const label = typeof parsed.flags["name"] === "string" && parsed.flags["name"].trim() ? parsed.flags["name"].trim() : name;
      if (found) await context.accounts.update("socialAccounts", found.id, fields as never);
      else await context.accounts.create("socialAccounts", { name: label, accountName: name, platform: "YOUTUBE", ...fields } as never);
      prompts.outro(`Saved to the account store. ${name} is loggedIn on ${channel}.`);
      return { code: 0, stdout: `log youtube cookies save: ${name} ${found ? "updated" : "added"} in the account store as a YOUTUBE socialAccount, loggedIn on ${channel}, cookies <set> (${Object.keys(request.cookies).length} of them).` };
    } catch (error) {
      return refuseError("youtube cookies save", error);
    }
  },
};
