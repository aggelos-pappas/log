import { createActor, fromPromise, toPromise } from "xstate";
import { appendAttempt, countArkoseToday, readAttempts, solverAvailability } from "../../captcha/router/index.ts";
import type { ConnectSession, ConnectStep } from "../../camofox/session/index.ts";
import { fromCamofoxStatus } from "../../camofox/worker/index.ts";
import type { DoctorResult, ScanResult, StatusResult, WorkerFailure } from "../../camofox/worker/index.ts";
import { prepareRun } from "../../browser/run/index.ts";
import type { PreparedRun } from "../../browser/run/index.ts";
import { ERROR_CATALOG } from "../../errors/catalog/index.ts";
import { syncDashboard } from "../../facebook/marketplace/agencyListing/index.ts";
import { classifySignal } from "../../platformKit/account/index.ts";
import { connectMachine } from "../../platformKit/connect/index.ts";
import type { ActOutput, ConnectActorInputs, ConnectOutput, ReadOutput, SaveOutput, SolveOutput } from "../../platformKit/connect/index.ts";
import { createInspector, formatTraceLine } from "../../observability/trace/index.ts";
import { recordAccountIssue } from "../../facebook/marketplace/replacement/index.ts";
import { browserSessionGate, recordSessionSave } from "../../platformKit/signIn/index.ts";
import type { SaveOutcome } from "../../platformKit/signIn/index.ts";
import { knownPlatformOfAccount } from "../runner/helpers/platforms.ts";
import { checkFacebookRunnable, checkRunnable, findAccount, listFacebookAccounts, saveCookies, saveDeviceProfile, savePlatformSession, saveSession, setAccountStatus, toFacebookCookies } from "../../platformKit/socialAccount/index.ts";
import type { FacebookAccount, RunPurpose } from "../../platformKit/socialAccount/index.ts";
import { JSON_FLAG, numberOf, parseArgs, parserSpecOf, refuse, refuseError, refuseInput } from "../runner/helpers/index.ts";
import { settleInBackground } from "../../rea/capture/index.ts";
import type { LoginSecrets } from "../../accounts/store/index.ts";
import type { Command, CommandContext, CommandInput, CommandResult, FlagSpec } from "../runner/types.ts";
import { renderConnect, renderDoctor, renderLoss, renderScan, summarizeConnect } from "./helpers/index.ts";

export * from "./helpers/index.ts";

export const DOCTOR_USAGE = "Usage: log facebook doctor [--json]";
export const CONNECT_USAGE = "Usage: log facebook connect --account <accountName> [--noPrompt] [--wait <seconds>] [--now]";

export const CONNECT_WAIT_SECONDS = 600;
export const SCAN_USAGE = "Usage: log facebook scan --account <accountName> [--json]\nRetired (#339): Marketplace listings were kept in Twenty, which log no longer uses.";
export const STATUS_USAGE = "Usage: log facebook status <listingId> --account <accountName> [--json]";

export const FACEBOOK_ACCOUNT_FLAG: FlagSpec = { name: "account", kind: "string", required: true, description: "The Facebook socialAccount's accountName" };


export const DOCTOR_INPUT: CommandInput = { forms: [{ words: [], summary: "Check python, facebook-camofox-client, Camoufox, the accounts, and which Facebook accounts may run", positionals: [], flags: [JSON_FLAG] }] };

export const CONNECT_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Sign a Facebook account in through its proxy (the connect machine) and save its cookies",
      positionals: [],
      flags: [
        FACEBOOK_ACCOUNT_FLAG,
        { name: "wait", kind: "integer", min: 10, max: 1800, description: `How long anything it can't handle waits for the owner in the visible window, in seconds (default ${CONNECT_WAIT_SECONDS})` },
        { name: "noPrompt", kind: "boolean", description: "Never prompt in the terminal (always set over MCP)" },
        { name: "now", kind: "boolean", description: "Skip the 10-minute launch gap only (rule 35)" },
      ],
    },
  ],
};

export const SCAN_INPUT: CommandInput = { forms: [{ words: [], summary: "Retired (#339): Read Marketplace > Selling live for one account and update its listings", positionals: [], flags: [FACEBOOK_ACCOUNT_FLAG, JSON_FLAG] }] };

export const STATUS_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      summary: "Open one Marketplace item page live and classify its status",
      positionals: [{ name: "listingId", kind: "string", required: true, description: "The Marketplace listing id" }],
      flags: [FACEBOOK_ACCOUNT_FLAG, JSON_FLAG],
    },
  ],
};

export async function openAccount(
  context: CommandContext,
  name: string,
  usage: string,
  value: string | true | undefined,
  purpose: RunPurpose,
  withLogin = false,
  skipLaunchGap = false,
): Promise<{ account: FacebookAccount; run: PreparedRun; login: LoginSecrets | null } | CommandResult> {
  if (typeof value !== "string") return { code: 1, error: "inputInvalid", stderr: `log ${name}: --account is required (log facebook accounts lists them)\n${usage}` };
  let account: FacebookAccount;
  try {
    account = await findAccount(context.accounts, value);
  } catch (error) {
    return refuseError(name, error);
  }
  let login: LoginSecrets | null = null;
  if (withLogin) {
    try {
      login = await context.accounts.loginSecrets(account.id);
    } catch (error) {
      return refuseError(name, error);
    }
  }
  const prepared = prepareRun(account, purpose, { now: (context.now ?? (() => new Date()))(), login, action: name, skipLaunchGap });
  if (!prepared.ok) return refuse(name, prepared.code, prepared.detail);
  return { account, run: prepared.run, login };
}

export async function openFacebookAccount(...args: Parameters<typeof openAccount>): ReturnType<typeof openAccount> {
  const [context, name, , value, purpose] = args;
  if (typeof value === "string") {
    try {
      const check = checkFacebookRunnable(await findAccount(context.accounts, value), purpose);
      if (!check.ok && check.code === "accountNotFacebook") return refuse(name, check.code, check.detail);
    } catch (error) {
      return refuseError(name, error);
    }
  }
  return openAccount(...args);
}

export async function keepNewDevice(context: CommandContext, account: FacebookAccount, run: PreparedRun): Promise<string | null> {
  const profile = run.newDeviceProfile();
  if (!profile) return null;
  try {
    return (await saveDeviceProfile(context.accounts, account, profile)) ? `Pinned a new device for ${account.accountName} in the account store.` : null;
  } catch (error) {
    return `Could not save ${account.accountName}'s new device to the account store: ${refuseError("device", error).stderr}`;
  }
}

export async function keepSession(context: CommandContext, account: FacebookAccount, run: PreparedRun): Promise<string | null> {
  if (!run.browserWrote()) return null;
  const state = run.readStorageState();
  const now = (context.now ?? (() => new Date()))();
  const facebook = !account.platform || account.platform === "FACEBOOK";
  let outcome: SaveOutcome;
  try {
    const saved = facebook
      ? (await saveSession(context.accounts, account.id, state)) ? { saved: true, code: null, detail: null } : { saved: false, code: "noPlatformSession", detail: "the browser has no Facebook c_user and xs cookies" }
      : await savePlatformSession(context.accounts, account.id, state, (held) => browserSessionGate(knownPlatformOfAccount(account), held), now);
    outcome = { ...saved, at: now.toISOString() };
  } catch (error) {
    const said = refuseError("session", error).stderr ?? "";
    recordSessionSave(account.id, { saved: false, code: "sessionSaveFailed", detail: said.slice(0, 300), at: now.toISOString() });
    return `Could not save ${account.accountName}'s browser session to the account store: ${said}`;
  }
  recordSessionSave(account.id, outcome);
  if (outcome.saved) return `Saved ${account.accountName}'s browser session (${state.cookies.length} cookies, ${state.origins.length} origin(s)) to the account store.`;
  return facebook ? null : `Kept ${account.accountName}'s stored session: ${outcome.detail} (${outcome.code}), so a signed-out browser saved nothing.`;
}

export function withNote(result: CommandResult, note: string | null): CommandResult {
  if (!note) return result;
  return { ...result, stderr: result.stderr ? `${result.stderr}
${note}` : note };
}

export async function withRun(
  context: CommandContext,
  name: string,
  account: FacebookAccount,
  run: PreparedRun,
  body: () => Promise<CommandResult>,
): Promise<CommandResult> {
  let result: CommandResult;
  try {
    result = await body();
  } catch (error) {
    result = refuseError(name, error);
  }
  try {
    const device = await keepNewDevice(context, account, run);
    const capture = run.captureDir ? settleInBackground(run.captureDir) : null;
    const session = name === "connect" ? null : await keepSession(context, account, run);
    const unsaved = [device, session].some((n) => n?.startsWith("Could not save"));
    const kept = unsaved ? `The account store didn't take everything: kept this run's device and session (login removed) at ${run.keep()}. Save them later: log facebook account resave ${account.accountName} --from <that folder>` : null;
    return withNote(withNote(withNote(withNote(result, device), session), capture), kept);
  } finally {
    run.cleanup();
  }
}

export async function workerFailed(context: CommandContext, name: string, account: FacebookAccount, failure: WorkerFailure): Promise<CommandResult> {
  let code = failure.code;
  if (code === "loginWall") code = classifySignal({ url: String(failure.url ?? ""), text: String(failure.bodySample ?? "") }) ?? "sessionExpired";
  const notes: string[] = [];
  if (ERROR_CATALOG[code].layer === "account") {
    try {
      const loss = await recordAccountIssue(context.accounts, account, code, failure.detail ?? null);
      if (loss) notes.push(renderLoss(loss));
    } catch (error) {
      notes.push(`(could not update the account store: ${refuseError(name, error).stderr})`);
    }
  }
  const result = refuse(name, code, failure.detail);
  return notes.length ? { ...result, stderr: `${result.stderr}\n${notes.join("\n")}` } : result;
}

export const doctorCommand: Command = {
  usage: DOCTOR_USAGE,
  platform: "facebook",
  name: "doctor",
  longRunning: true,
  effect: "browser",
  input: DOCTOR_INPUT,
  summary: "Check python, facebook-camofox-client, Camoufox, the accounts, and which accounts may run",
  args: "[--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(DOCTOR_INPUT));
    if (!parsed.ok || parsed.positionals.length > 0) {
      return { code: 1, stderr: `log facebook doctor: ${parsed.ok ? `unexpected argument "${parsed.positionals[0]}"` : parsed.error}\n${DOCTOR_USAGE}` };
    }
    const raw = await context.worker({ action: "doctor" });
    if (!("checks" in raw)) return refuse("doctor", (raw as WorkerFailure).code, (raw as WorkerFailure).detail);
    const result = raw as DoctorResult;
    let accounts: { accountName: string; ready: boolean; why: string | null; hasCookies: boolean }[] = [];
    let storeError: string | null = null;
    try {
      accounts = (await listFacebookAccounts(context.accounts)).map((account) => {
        const check = checkRunnable(account, "run");
        return {
          accountName: account.accountName,
          ready: check.ok,
          why: check.ok ? null : `${check.code}: ${check.detail}`,
          hasCookies: toFacebookCookies(account.cookies).length > 0,
        };
      });
    } catch (error) {
      storeError = refuseError("doctor", error).stderr ?? "the account store failed";
    }
    const code = result.ok && !storeError ? 0 : 1;
    if (parsed.flags["json"]) return { code, stdout: JSON.stringify({ ok: code === 0, checks: result.checks, storeError, accounts }, null, 2) };
    return { code, stdout: renderDoctor(result.checks, accounts, storeError) };
  },
};

export const connectCommand: Command = {
  usage: CONNECT_USAGE,
  platform: "facebook",
  name: "connect",
  longRunning: true,
  noPrompt: "--noPrompt",
  effect: "browser",
  input: CONNECT_INPUT,
  summary: "Sign a Facebook account in through its proxy (the connect machine), save its cookies",
  args: "--account <name> [--noPrompt] [--wait <seconds>] [--now]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(CONNECT_INPUT));
    if (!parsed.ok) return refuseInput("facebook connect", parsed.error, CONNECT_USAGE);
    const noPrompt = Boolean(parsed.flags["noPrompt"]);
    const waitSeconds = numberOf(parsed, "wait") ?? CONNECT_WAIT_SECONDS;
    const opened = await openFacebookAccount(context, "connect", CONNECT_USAGE, parsed.flags["account"], "connect", noPrompt, Boolean(parsed.flags["now"]));
    if (!("run" in opened)) return opened;
    const { account, run, login } = opened;
    return withRun(context, "connect", account, run, async () => {
      let session: ConnectSession | null = null;
      const call = <T>(step: ConnectStep, params: Record<string, unknown> = {}) =>
        (session ??= context.connectSession({
          accountId: account.id,
          storageStatePath: run.statePath,
          proxyPath: run.proxyPath,
          devicePath: run.devicePath,
          captureDir: run.captureDir!,
          loginPath: run.loginPath,
        })).call<T>(step, params);
      const machine = connectMachine.provide({
        actors: {
          open: fromPromise<ActOutput, undefined>(() => call("open")),
          read: fromPromise<ReadOutput, undefined>(() => call("read")),
          submitCredentials: fromPromise<ActOutput, ConnectActorInputs["submitCredentials"]>(({ input }) => call("submitCredentials", input)),
          chooseAuthApp: fromPromise<ActOutput, undefined>(() => call("chooseAuthApp")),
          submitCode: fromPromise<ActOutput, ConnectActorInputs["submitCode"]>(({ input }) => call("submitCode", input)),
          dismiss: fromPromise<ActOutput, ConnectActorInputs["dismiss"]>(({ input }) => call("dismiss", input)),
          save: fromPromise<SaveOutput, undefined>(() => call("save")),
          solveCaptcha: fromPromise<SolveOutput, ConnectActorInputs["solveCaptcha"]>(({ input }) => call("solveCaptcha", input)),
        },
      });
      const actor = createActor(machine, {
        id: `connect:${account.accountName}`,
        input: {
          accountId: account.accountName,
          hasPassword: Boolean(login?.email && login?.password),
          hasTotp: Boolean(login?.totpSecret),
          availability: solverAvailability(),
          arkoseToday: countArkoseToday(readAttempts(), account.accountName),
          timing: { deadlineMs: waitSeconds * 1000, pollMs: 5000, codeWindowMs: 30_000, ...context.connectTiming },
        },
        inspect: createInspector((line) => context.err(formatTraceLine(line)), summarizeConnect),
      });
      let output: ConnectOutput;
      try {
        actor.start();
        output = (await toPromise(actor)) as ConnectOutput;
      } finally {
        if (session) await (session as ConnectSession).close();
      }
      for (const attempt of output.captchaAttempts) appendAttempt(attempt);
      return await connectEnded(context, account, run, output);
    });
  },
};

async function connectEnded(context: CommandContext, account: FacebookAccount, run: PreparedRun, output: ConnectOutput): Promise<CommandResult> {
  const lines = [renderConnect(account.accountName, output)];
  if (output.result === "connected") {
    const cookies = run.readCookies();
    if (cookies.length === 0) return refuse("connect", "neverConnected", "the browser saved no cookies");
    await saveCookies(context.accounts, account.id, cookies);
    lines.push(`Saved ${cookies.length} Facebook cookies for ${account.accountName} to the account store.`);
    const issue = classifySignal({ url: output.page?.path ?? "", text: output.bodySample ?? "" });
    if (issue && issue !== "loginWall" && issue !== "sessionExpired" && issue !== "readOnlyLimited") {
      const loss = await recordAccountIssue(context.accounts, account, issue, "seen on Marketplace right after signing in");
      lines.push(`Signed in, but Marketplace shows ${issue}.`);
      if (loss) lines.push(renderLoss(loss));
      return { code: 1, stdout: lines.join("\n"), stderr: refuse("connect", issue, "seen on Marketplace right after signing in").stderr };
    }
    if (account.status === "needsLogin" || account.status === "checkpoint") {
      await setAccountStatus(context.accounts, account.id, "active", "connected", "signed in through its proxy");
      lines.push(`${account.accountName} is ACTIVE again.`);
    }
    return { code: 0, stdout: lines.join("\n") };
  }
  const failure = output.failure!;
  if (ERROR_CATALOG[failure.code].layer === "account") {
    try {
      const loss = await recordAccountIssue(context.accounts, account, failure.code, failure.detail ?? null);
      if (loss) lines.push(renderLoss(loss));
    } catch (error) {
      lines.push(`(could not update the account store: ${refuseError("connect", error).stderr})`);
    }
  }
  return { code: 1, stdout: lines.join("\n"), stderr: refuse("connect", failure.code, failure.detail).stderr };
}

export const scanCommand: Command = {
  usage: SCAN_USAGE,
  platform: "facebook",
  name: "scan",
  longRunning: true,
  effect: "browser",
  input: SCAN_INPUT,
  summary: "Retired (#339): the Selling scan",
  args: "--account <name> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(SCAN_INPUT));
    if (!parsed.ok) return refuseInput("facebook scan", parsed.error, SCAN_USAGE);
    const opened = await openFacebookAccount(context, "scan", SCAN_USAGE, parsed.flags["account"], "run");
    if (!("run" in opened)) return opened;
    const { account, run } = opened;
    return withRun(context, "scan", account, run, async () => {
      const raw = await context.worker({
        action: "marketplace.scan",
        account_id: account.id,
        storage_state_path: run.statePath,
        proxy_path: run.proxyPath,
        device_path: run.devicePath,
        capture_dir: run.captureDir,
      });
      if (!raw.ok) return await workerFailed(context, "scan", account, raw);
      const result = raw as ScanResult;
      const issue = classifySignal({ url: result.url, text: result.bodySample });
      const loss = issue && issue !== "loginWall" && issue !== "readOnlyLimited" ? await recordAccountIssue(context.accounts, account, issue, "seen on Marketplace > Selling") : null;
      const updated = await syncDashboard(context.accounts, account.id, result.listings);
      if (parsed.flags["json"]) return { code: 0, stdout: JSON.stringify({ accountName: account.accountName, ...result, issue, updated }, null, 2) };
      return { code: 0, stdout: [renderScan(result), `Updated ${updated} listing(s) in the account store.`, ...(loss ? [renderLoss(loss)] : [])].join("\n") };
    });
  },
};

export const statusCommand: Command = {
  usage: STATUS_USAGE,
  platform: "facebook",
  name: "status",
  longRunning: true,
  effect: "browser",
  input: STATUS_INPUT,
  summary: "Open one Marketplace item page live and classify its status",
  args: "<listingId> --account <name> [--json]",
  async run(context, argv) {
    const parsed = parseArgs(argv, parserSpecOf(STATUS_INPUT));
    if (!parsed.ok) return refuseInput("facebook status", parsed.error, STATUS_USAGE);
    const [listingId, extra] = parsed.positionals;
    if (listingId === undefined) return { code: 1, error: "inputInvalid", stderr: `log facebook status: a listing id is required\n${STATUS_USAGE}` };
    if (extra !== undefined) return { code: 1, error: "inputInvalid", stderr: `log facebook status: unexpected argument "${extra}"\n${STATUS_USAGE}` };
    const opened = await openFacebookAccount(context, "status", STATUS_USAGE, parsed.flags["account"], "run");
    if (!("run" in opened)) return opened;
    const { account, run } = opened;
    return withRun(context, "status", account, run, async () => {
      const raw = await context.worker({
        action: "marketplace.status",
        account_id: account.id,
        storage_state_path: run.statePath,
        proxy_path: run.proxyPath,
        device_path: run.devicePath,
        capture_dir: run.captureDir,
        params: { listing_id: listingId },
      });
      if (!raw.ok) return await workerFailed(context, "status", account, raw);
      const result = raw as StatusResult;
      const status = fromCamofoxStatus(result.status);
      if (parsed.flags["json"]) return { code: 0, stdout: JSON.stringify({ accountName: account.accountName, ...result, status }, null, 2) };
      return {
        code: 0,
        stdout: [`${result.title ?? "(no title)"}`, `  Listing ID  ${result.listingId}`, `  Live status ${status}`, `  URL         ${result.listingUrl}`].join("\n"),
      };
    });
  },
};
