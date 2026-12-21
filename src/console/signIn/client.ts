import { PLATFORM_SITES, PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../cli/runner/helpers/platforms.ts";
import type { CommandContext } from "../../cli/runner/types.ts";
import { cookieCommandOf, cookieSaveBy, liveWiring, signInActorsOf } from "../../cli/sessions/helpers/index.ts";
import { logDbSignInStore, runSignIn } from "../../platformKit/signIn/index.ts";
import type { SignInActors, SignInResult as MachineResult, SignInRoute, SignInStore } from "../../platformKit/signIn/index.ts";
import type { ConnectionAccount } from "../connections/index.ts";
import { localAccountsPath, readLocalAccounts, upsertLocalAccount, writeLocalAccounts } from "../../accounts/store/index.ts";
import { inProcessToolCaller } from "../accountCheck/index.ts";
import type { CheckToolCaller } from "../accountCheck/index.ts";
import { connectionIdOf, loadConnectionsView } from "../connections/index.ts";
import { allCookies, parseCookies } from "./helpers/cookies.ts";
import { COOKIE_NAMES, DIRECT_PASSWORD_PLATFORMS, PASSWORD_PLATFORMS, SIGN_IN_METHODS } from "./types.ts";
import { cookieText, holdChallenge, runXLogin, takeChallenge, type XLoginAnswer, type XLoginRunner } from "./helpers/xPassword.ts";
import { BROWSER_PLATFORMS, browserCookies, browserIdentityOf, importBrowserSession } from "./helpers/browserImport.ts";
import type { SignInMethod, SignInPrompts, SignInRequest, SignInResult } from "./types.ts";

type Env = Record<string, string | undefined>;

export interface ConsoleSignInDeps {
  callTool?: CheckToolCaller;
  xLogin?: XLoginRunner;
  importContext?: () => Promise<CommandContext>;
  actors?: (route: SignInRoute, cookieContext: () => Promise<CommandContext>, callTool: CheckToolCaller) => SignInActors;
  store?: SignInStore;
  now?: () => Date;
  importStateRoot?: string;
}

export const signInDeps: { context: () => Promise<Partial<CommandContext>> } = {
  context: async () => ({}),
};

function text(value: unknown, max: number): string {
  if (typeof value !== "string") throw new Error("signInInputInvalid");
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max || /[\r\n\0]/.test(trimmed)) throw new Error("signInInputInvalid");
  return trimmed;
}

export function signInRequestOf(input: Record<string, unknown>): SignInRequest {
  const platform = String(input.platform ?? "") === "x" ? "twitter" : String(input.platform ?? "");
  if (!(PLATFORMS as readonly string[]).includes(platform)) throw new Error("signInInputInvalid");
  if (!(SIGN_IN_METHODS as readonly unknown[]).includes(input.method)) throw new Error("signInInputInvalid");
  const method = input.method as SignInMethod;
  const account = text(input.account, 120).replace(/^@/, "");
  if (method === "browser") return { platform: platform as Platform, method, account };
  if (method === "code") {
    const password = typeof input.password === "string" && input.password ? text(input.password, 1024) : undefined;
    return { platform: platform as Platform, method, account, challengeId: text(input.challengeId, 64), answer: text(input.answer, 320), ...(password ? { password } : {}) };
  }
  if (method === "cookies") {
    if (typeof input.cookies !== "string" || !input.cookies.trim() || input.cookies.length > 65536) throw new Error("signInInputInvalid");
    return { platform: platform as Platform, method: "cookies", account, cookies: input.cookies };
  }
  return { platform: platform as Platform, method: "password", account, username: text(input.username, 320), password: text(input.password, 1024) };
}

export function answeringPrompts(answers: string[]): SignInPrompts {
  return {
    intro: () => {},
    outro: () => {},
    cancel: () => {},
    password: async (option) => {
      const value = answers.shift() ?? "";
      return option.validate?.(value) ? Symbol.for("clack:cancel") : value;
    },
  };
}

async function cookieContext(answers: string[]): Promise<CommandContext> {
  const { createContext } = await import("../../cli/runner/client.ts");
  const quiet = () => {};
  return createContext({ ...(await signInDeps.context()), out: quiet, err: quiet, cookiePrompts: answeringPrompts(answers) });
}

function defaultActors(route: SignInRoute, context: () => Promise<CommandContext>, callTool: CheckToolCaller): SignInActors {
  return signInActorsOf(liveWiring(callTool, cookieSaveBy(context)), route);
}

function knownAccount(request: SignInRequest, env: Env) {
  return loadConnectionsView(env).accounts.find((account) => account.platform === request.platform && account.name.toLowerCase() === request.account.toLowerCase());
}

async function machineSignIn(request: SignInRequest, deps: ConsoleSignInDeps, env: Env = process.env): Promise<SignInResult> {
  const route: SignInRoute = request.method === "cookies" ? "cookies" : "browser";
  if (route === "browser" && !knownAccount(request, env)) upsertLocalAccount({ accountName: request.account, platform: PLATFORM_SITES[request.platform].accountPlatform }, localAccountsPath(env));
  const known = knownAccount(request, env);
  if (!known && route === "browser") throw new Error("accountNotFound");
  let answers: string[] = [];
  if (route === "cookies") {
    const names = COOKIE_NAMES[request.platform];
    if (!names || !(await cookieCommandOf(request.platform))) throw new Error("cookieSignInUnavailable");
    const values = parseCookies(request.cookies, names);
    answers = names.map((name) => values[name]);
  }
  const account = known ? { id: known.id, name: known.name, platform: known.platform, status: known.status, state: known.state, checkedAt: known.checkedAt, lastCheck: known.lastCheck } : { id: connectionIdOf(request.platform, request.account), name: request.account, platform: request.platform };
  const callTool = deps.callTool ?? (await inProcessToolCaller());
  const actors = (deps.actors ?? defaultActors)(route, () => cookieContext(answers), callTool);
  const result = await runSignIn({ account, route }, { actors, store: deps.store });
  const detail = result.state === "signedIn" ? "signedIn" : result.state === "waitingForOwner" ? "browserOpened" : (result.save?.detail ?? result.detail ?? result.code ?? result.state);
  return { signedIn: result.state === "signedIn", next: result.state === "waitingForOwner" ? "browserCheck" : "none", accountId: account.id, detail: detail.split("\n")[0].slice(0, 300), state: result.state };
}

export async function finishConsoleSignIn(account: ConnectionAccount, deps: ConsoleSignInDeps = {}): Promise<MachineResult | null> {
  const store = deps.store ?? logDbSignInStore();
  const held = store.load(account.id);
  if (!held) return null;
  const callTool = deps.callTool ?? (await inProcessToolCaller());
  const actors = (deps.actors ?? defaultActors)(held.route, () => cookieContext([]), callTool);
  return runSignIn({ account: { id: account.id, name: account.name, platform: account.platform, status: account.status, state: account.state, checkedAt: account.checkedAt, lastCheck: account.lastCheck }, finish: true }, { actors, store });
}

export function saveAccountLogin(request: SignInRequest, env: Env = process.env): SignInResult {
  if (!PASSWORD_PLATFORMS.includes(request.platform)) throw new Error("passwordSignInUnavailable");
  const path = localAccountsPath(env);
  const rows = readLocalAccounts(path);
  const store = PLATFORM_SITES[request.platform].accountPlatform;
  const matches = (item: Record<string, unknown>) => String(item.platform ?? "").toLowerCase() === store.toLowerCase() && String(item.accountName ?? item.name ?? "").toLowerCase() === request.account.toLowerCase();
  if (!rows.some(matches)) upsertLocalAccount({ accountName: request.account, platform: store }, path);
  const saved = readLocalAccounts(path);
  const row = saved.find(matches);
  if (!row) throw new Error("accountNotFound");
  Object.assign(row, { email: request.username, password: request.password, updatedAt: new Date().toISOString() });
  writeLocalAccounts(saved, path);
  return { signedIn: false, next: "browserCheck", accountId: connectionIdOf(request.platform, String(row.accountName ?? row.name)), detail: "loginSaved", state: "signInNeeded" };
}

async function xLoginAnswered(request: SignInRequest, answer: XLoginAnswer, env: Env, deps: ConsoleSignInDeps): Promise<SignInResult> {
  const accountId = connectionIdOf(request.platform, request.account);
  if (!answer.ok) return { signedIn: false, next: "none", accountId, detail: answer.detail, state: "signInNeeded" };
  if (answer.done) return machineSignIn({ platform: request.platform, method: "cookies", account: request.account, cookies: cookieText(answer.cookies) }, deps);
  const id = holdChallenge({ account: request.account, platform: request.platform, state: answer.state, kind: answer.challenge }, Date.now(), env);
  return { signedIn: false, next: "code", accountId, detail: answer.prompt, state: "signInNeeded", challenge: { id, kind: answer.challenge, prompt: answer.prompt } };
}

async function directPasswordSignIn(request: SignInRequest, env: Env, deps: ConsoleSignInDeps): Promise<SignInResult> {
  const run = deps.xLogin ?? runXLogin;
  if (request.method === "code") {
    const held = takeChallenge(request.challengeId ?? "", Date.now(), env);
    if (!held || held.account.toLowerCase() !== request.account.toLowerCase() || held.platform !== request.platform) return { signedIn: false, next: "none", accountId: connectionIdOf(request.platform, request.account), detail: "That code expired. Start the sign-in again.", state: "signInNeeded" };
    return xLoginAnswered(request, await run({ step: "continue", state: held.state, answer: request.answer, ...(request.password ? { password: request.password } : {}) }), env, deps);
  }
  return xLoginAnswered(request, await run({ step: "begin", username: request.username, password: request.password }), env, deps);
}

export async function signInFromBrowser(input: Record<string, unknown>, deps: ConsoleSignInDeps = {}): Promise<SignInResult> {
  const platform = String(input.platform ?? "") === "x" ? "twitter" : String(input.platform ?? "");
  if (!(PLATFORMS as readonly string[]).includes(platform)) throw new Error("signInInputInvalid");
  if (!BROWSER_PLATFORMS[platform as Platform]) throw new Error("cookieSignInUnavailable");
  if (typeof input.cookies !== "string" || input.cookies.length > 65536) throw new Error("signInInputInvalid");
  const cookies = browserCookies(input.cookies);
  const context = await (deps.importContext ?? (() => cookieContext([])))();
  return importBrowserSession(context, platform as Platform, cookies, deps.now?.() ?? new Date(), browserIdentityOf(input.browser), deps.importStateRoot);
}

async function pastedImport(request: SignInRequest, deps: ConsoleSignInDeps): Promise<SignInResult> {
  const context = await (deps.importContext ?? (() => cookieContext([])))();
  return importBrowserSession(context, request.platform, allCookies(request.cookies), deps.now?.() ?? new Date(), null, deps.importStateRoot);
}

export async function signInConsoleAccount(input: Record<string, unknown>, env: Env = process.env, deps: ConsoleSignInDeps = {}): Promise<SignInResult> {
  if (input.source === "browser" && input.method === "cookies") return signInFromBrowser(input, deps);
  const request = signInRequestOf(input);
  if ((request.method === "password" || request.method === "code") && DIRECT_PASSWORD_PLATFORMS.includes(request.platform)) return directPasswordSignIn(request, env, deps);
  if (request.method === "code") throw new Error("passwordSignInUnavailable");
  if (request.method === "cookies" && !COOKIE_NAMES[request.platform] && BROWSER_PLATFORMS[request.platform]) return pastedImport(request, deps);
  return request.method === "password" ? saveAccountLogin(request, env) : machineSignIn(request, deps, env);
}
