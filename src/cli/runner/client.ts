import { readGroupDirect } from "../read/helpers/directApi.ts";
import { runTwitterEngine, runTwitterEngineLive } from "../../twitter/account/session/index.ts";
import { runInspectSession, sendInspectCommand } from "../../browser/inspect/index.ts";
import { startConnectSession, startProfileSession, startSession } from "../../camofox/session/index.ts";
import { runWorker } from "../../camofox/worker/index.ts";
import { listAccounts } from "../../platformKit/account/index.ts";
import { listListings } from "../../facebook/marketplace/listing/index.ts";
import { createAccountStore } from "../../accounts/store/index.ts";
import { runRedditEngine } from "../../reddit/account/session/index.ts";
import { runDiscordEngine, runDiscordEngineLive } from "../../discord/account/session/index.ts";
import { isPlatform, renderUsage, resolvePlatformForm, resultCodeOf, RETIRED_COMMANDS } from "./helpers/index.ts";
import { COMMAND_INDEX } from "./helpers/commandIndex.ts";
import { dbOverride, writesSinceOpen } from "../../storage/schema/index.ts";
import type { CommandIndexEntry } from "./helpers/commandIndex.ts";
import type { Command, CommandContext } from "./types.ts";
import { runLinkedinEngine } from "../../linkedin/account/session/index.ts";
import { runSlackEngine, runSlackEngineLive } from "../../slack/account/session/index.ts";
import { runInstagramEngine, runInstagramEngineLive } from "../../instagram/account/session/index.ts";
import { runTiktokEngine } from "../../tiktok/account/session/index.ts";
import { runYoutubeEngine } from "../../youtube/account/session/index.ts";
import { runFiverrEngine } from "../../fiverr/account/session/index.ts";
import { runTelegramEngine, runTelegramEngineLive } from "../../telegram/account/session/index.ts";
import { runGmailEngine, runGmailEngineLive } from "../../gmail/account/session/index.ts";

export const ALIASES: Record<string, string> = {
  firefoxCapture: "capture",
  kb: "memory",
  "--help": "help",
  "--version": "version",
  "-h": "help",
  help: "help",
};

export function createContext(overrides: Partial<CommandContext> = {}): CommandContext {
  return {
    load: overrides.load ?? (() => ({ listings: listListings(), accounts: listAccounts() })),
    accounts: overrides.accounts ?? createAccountStore(),
    worker: overrides.worker ?? runWorker,
    session: overrides.session ?? startSession,
    connectSession: overrides.connectSession ?? startConnectSession,
    profileSession: overrides.profileSession ?? startProfileSession,
    inspectSession: overrides.inspectSession ?? runInspectSession,
    sendInspect: overrides.sendInspect ?? defaultSendInspect,
    adsPower: overrides.adsPower,
    decisions: overrides.decisions,
    embedder: overrides.embedder,
    connectTiming: overrides.connectTiming,
    out: overrides.out ?? ((line) => console.log(line)),
    err: overrides.err ?? ((line) => console.error(line)),
    refused: overrides.refused,
    image: overrides.image,
    now: overrides.now ?? (() => new Date()),
    sleep: overrides.sleep,
    cancelled: overrides.cancelled,
    cookiePrompts: overrides.cookiePrompts,
    directRead: overrides.directRead ?? readGroupDirect,
    directTwitter: overrides.directTwitter ?? runTwitterEngine,
    directTwitterLive: overrides.directTwitterLive ?? runTwitterEngineLive,
    directReddit: overrides.directReddit ?? runRedditEngine,
    directDiscord: overrides.directDiscord ?? runDiscordEngine,
    directDiscordLive: overrides.directDiscordLive ?? runDiscordEngineLive,
    directLinkedin: overrides.directLinkedin ?? runLinkedinEngine,
    directSlack: overrides.directSlack ?? runSlackEngine,
    directSlackLive: overrides.directSlackLive ?? runSlackEngineLive,
    directInstagram: overrides.directInstagram ?? runInstagramEngine,
    directInstagramLive: overrides.directInstagramLive ?? runInstagramEngineLive,
    directTiktok: overrides.directTiktok ?? runTiktokEngine,
    directYoutube: overrides.directYoutube ?? runYoutubeEngine,
    directFiverr: overrides.directFiverr ?? runFiverrEngine,
    directTelegram: overrides.directTelegram ?? runTelegramEngine,
    directTelegramLive: overrides.directTelegramLive ?? runTelegramEngineLive,
    directGmail: overrides.directGmail ?? runGmailEngine,
    directGmailLive: overrides.directGmailLive ?? runGmailEngineLive,
  };
}

export function takeProxyMs(argv: string[]): { argv: string[]; proxyMs: number | null; error: string | null } {
  const rest: string[] = [];
  let proxyMs: number | null = null;
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const value = token === "--proxyMs" ? argv[++i] : token.startsWith("--proxyMs=") ? token.slice(10) : null;
    if (value === null) {
      rest.push(token);
      continue;
    }
    const ms = Number(value);
    if (!Number.isInteger(ms) || ms < 500 || ms > 60_000) return { argv, proxyMs: null, error: "--proxyMs must be 500 to 60000 ms" };
    proxyMs = ms;
  }
  return { argv: rest, proxyMs, error: null };
}

export const defaultSendInspect: CommandContext["sendInspect"] = (current, action, args, timeoutMs, expect, options) => sendInspectCommand(current, action, args, timeoutMs, 50, expect, options);

export async function runWith(argv: string[], context: Partial<CommandContext> | undefined, dispatch: (ctx: CommandContext, argv: string[]) => Promise<number>): Promise<number> {
  const ctx = createContext(context);
  const proxy = takeProxyMs(argv);
  if (proxy.error) {
    ctx.err(proxy.error);
    ctx.refused?.("inputInvalid");
    return 1;
  }
  if (proxy.proxyMs === null) return dispatch(ctx, proxy.argv);
  const before = process.env.LOG_PROXY_MAX_MS;
  process.env.LOG_PROXY_MAX_MS = String(proxy.proxyMs);
  ctx.err(`Proxy speed limit for this run: ${proxy.proxyMs} ms (--proxyMs).`);
  try {
    return await dispatch(ctx, proxy.argv);
  } finally {
    if (before === undefined) delete process.env.LOG_PROXY_MAX_MS;
    else process.env.LOG_PROXY_MAX_MS = before;
  }
}

function findIn<C extends { name: string; platform: string }>(all: readonly C[]) {
  return (name: string, platform?: string) => (platform ? all.find((c) => c.name === (ALIASES[name] ?? name) && c.platform === platform) : undefined) ?? all.find((c) => c.name === (ALIASES[name] ?? name) && !isPlatform(c.platform)) ?? all.find((c) => c.name === (ALIASES[name] ?? name));
}

export async function dispatchWith(ctx: CommandContext, argv: string[], commands: readonly Command[]): Promise<number> {
  const [first, ...rest] = argv;
  const requested = first === undefined ? "help" : (ALIASES[first] ?? first);
  if (requested === "help") {
    ctx.out(renderUsage([...commands]));
    return 0;
  }
  if (RETIRED_COMMANDS[requested]) { ctx.err(RETIRED_COMMANDS[requested](rest)); ctx.refused?.("toolUnknown"); return 1; }
  const form = resolvePlatformForm([requested, ...rest], findIn(commands));
  if (!form.ok) {
    ctx.err(form.error);
    ctx.refused?.("inputInvalid");
    return 1;
  }
  if (!form.command) {
    ctx.refused?.("toolUnknown");
    ctx.err(`Unknown command: ${first}
`);
    ctx.err(renderUsage([...commands]));
    return 2;
  }
  return runOne(ctx, form.command, form.argv);
}

function withDb(stdout: string, path: string): string {
  try {
    const parsed = JSON.parse(stdout) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? JSON.stringify({ ...parsed, db: path }, null, 2) : stdout;
  } catch {
    return stdout;
  }
}

async function runOne(ctx: CommandContext, command: Command, argv: string[]): Promise<number> {
  const override = dbOverride();
  const before = override ? writesSinceOpen(override) : 0;
  const result = await command.run(ctx, argv);
  const wrote = override && writesSinceOpen(override) > before ? override : null;
  if (wrote) {
    ctx.err(`writing to ${wrote} (LOG_DB is set; not your usual log.db)`);
    ctx.wroteTo?.(wrote);
  }
  const stdout = wrote && result.stdout ? withDb(result.stdout, wrote) : result.stdout;
  if (stdout) ctx.out(stdout);
  if (result.stderr) ctx.err(result.stderr);
  const code = resultCodeOf(result);
  if (code) ctx.refused?.(code);
  return result.code;
}

export async function loadIndexed(entry: CommandIndexEntry): Promise<Command | undefined> {
  const loaded = (await import(`../../../${entry.module}`)) as Record<string, unknown>;
  return loaded[entry.exportName] as Command | undefined;
}

export async function runFast(argv: string[], context?: Partial<CommandContext>, full: () => Promise<(argv: string[], context?: Partial<CommandContext>) => Promise<number>> = async () => (await import("./index.ts")).runCli): Promise<number> {
  const [first, ...rest] = takeProxyMs(argv).argv;
  const requested = first === undefined ? "help" : (ALIASES[first] ?? first);
  const form = requested === "help" ? null : resolvePlatformForm([requested, ...rest], findIn(COMMAND_INDEX));
  const entry = form?.ok && form.command ? form.command : null;
  const command = entry ? await loadIndexed(entry) : undefined;
  if (!entry || !command || command.name !== entry.name) return (await full())(argv, context);
  if (command.longRunning) {
    const [{ gateCli }, { busyJob, heldByOther }] = await Promise.all([import("../../platformKit/gates/client.ts"), import("../../mcp/jobs/index.ts")]);
    const held = gateCli(command, rest, { busy: (account) => heldByOther(busyJob(account)) });
    if (held) {
      (context?.err ?? ((line: string) => console.error(line)))(held.message);
      context?.refused?.(held.code);
      return 1;
    }
  }
  return runWith(argv, context, (ctx, args) => {
    const again = resolvePlatformForm([ALIASES[args[0]] ?? args[0], ...args.slice(1)], findIn([command]));
    return again.ok && again.command ? runOne(ctx, again.command, again.argv) : dispatchWith(ctx, args, [command]);
  });
}
