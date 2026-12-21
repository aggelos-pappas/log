import { rmSync } from "node:fs";
import { dirname } from "node:path";
import type { Platform } from "../../../cli/runner/helpers/platforms.ts";
import type { CommandContext } from "../../../cli/runner/types.ts";
import { platformStateRoot } from "../../../directApi/engine/client.ts";
import { browserFile, isMobileBrowser, saveBrowser } from "../../../linkedin/account/browser/index.ts";
import type { LinkedinBrowser } from "../../../linkedin/account/browser/types.ts";
import { toFacebookAccount, type SocialAccountRow } from "../../../platformKit/socialAccount/index.ts";
import { connectionIdOf } from "../../connections/index.ts";
import type { SignInResult } from "../types.ts";

type EngineKey = "directTwitter" | "directLinkedin" | "directSlack" | "directYoutube" | "directInstagram" | "directReddit" | "directTiktok";

export const BROWSER_PLATFORMS: Readonly<Partial<Record<Platform, { engine: EngineKey; store: string }>>> = {
  twitter: { engine: "directTwitter", store: "TWITTER" },
  linkedin: { engine: "directLinkedin", store: "LINKEDIN" },
  slack: { engine: "directSlack", store: "SLACK" },
  youtube: { engine: "directYoutube", store: "YOUTUBE" },
  instagram: { engine: "directInstagram", store: "INSTAGRAM" },
  reddit: { engine: "directReddit", store: "REDDIT" },
  tiktok: { engine: "directTiktok", store: "TIKTOK" },
};

const NAME = /^[A-Za-z0-9._\-%]{1,100}$/;

export function browserCookies(text: string): Record<string, string> {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("cookiesIncomplete"); }
  if (!Array.isArray(parsed) || parsed.length > 300) throw new Error("cookiesIncomplete");
  const cookies: Record<string, string> = {};
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const { name, value } = item as Record<string, unknown>;
    if (typeof name === "string" && typeof value === "string" && name && value.length <= 8192) cookies[name] = value;
  }
  if (!Object.keys(cookies).length) throw new Error("cookiesIncomplete");
  return cookies;
}

const IDENTITY_LIMITS: Record<keyof LinkedinBrowser, number> = { userAgent: 512, secChUa: 512, secChUaMobile: 2, secChUaPlatform: 64, acceptLanguage: 256, xLiTrack: 2048 };

export function browserIdentityOf(value: unknown): LinkedinBrowser | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entry = value as Record<string, unknown>;
  const identity: Partial<LinkedinBrowser> = {};
  for (const [key, limit] of Object.entries(IDENTITY_LIMITS) as [keyof LinkedinBrowser, number][]) {
    const field = entry[key];
    if (typeof field === "string" && field.trim() && field.length <= limit && !/[\r\n]/.test(field)) identity[key] = field.trim();
  }
  if (!identity.userAgent || identity.userAgent.length < 10) return null;
  return identity as LinkedinBrowser;
}

const PROBE = "browserImport";

export function nameOf(answer: Record<string, unknown>): string {
  for (const key of ["screenName", "username", "userName", "handle", "publicId", "name"]) {
    const value = answer[key];
    if (typeof value !== "string") continue;
    const name = value.replace(/^@/, "").replace(/\s+/g, "");
    if (NAME.test(name) && name !== PROBE) return name;
  }
  return "";
}

export async function importBrowserSession(context: CommandContext, platform: Platform, cookies: Record<string, string>, now: Date = new Date(), browser: LinkedinBrowser | null = null, stateRoot: string = platformStateRoot(platform)): Promise<SignInResult> {
  const known = BROWSER_PLATFORMS[platform];
  if (!known) throw new Error("cookieSignInUnavailable");
  const refusedEarly = (detail: string): SignInResult => ({ signedIn: false, next: "none", accountId: "", detail, state: "signInNeeded" });
  const carriesIdentity = platform === "linkedin" && browser !== null;
  if (carriesIdentity && isMobileBrowser(browser)) return refusedEarly("This browser looks like a phone. Connect LinkedIn from desktop Chrome.");
  if (carriesIdentity) saveBrowser(stateRoot, PROBE, browser);
  try {
    return await importChecked(context, platform, known, cookies, now, carriesIdentity ? browser : null, stateRoot);
  } finally {
    if (carriesIdentity) rmSync(dirname(browserFile(stateRoot, PROBE)), { recursive: true, force: true });
  }
}

async function importChecked(context: CommandContext, platform: Platform, known: { engine: EngineKey; store: string }, cookies: Record<string, string>, now: Date, browser: LinkedinBrowser | null, stateRoot: string): Promise<SignInResult> {
  const engine = context[known.engine] as ((account: unknown, spec: { action: string }) => unknown) | undefined;
  if (!engine) throw new Error("signInRouteUnavailable");
  const probe = toFacebookAccount({ id: PROBE, accountName: PROBE, name: PROBE, platform: known.store, cookies } as SocialAccountRow);
  const run = (await engine(probe, { action: "ping" })) as { answer?: Record<string, unknown>; refreshed?: Record<string, string> } | null;
  const answer = run?.answer ?? {};
  const refused = (detail: string): SignInResult => ({ signedIn: false, next: "none", accountId: "", detail, state: "signInNeeded" });
  if (answer.ok !== true || answer.loginState !== "loggedIn") return refused(`${String(answer.detail ?? "The browser's session wasn't accepted")}`.split("\n")[0].slice(0, 300));
  const name = nameOf(answer);
  if (!name) return refused("Signed in, but the account's name didn't come back. Paste cookies instead.");
  if (browser) saveBrowser(stateRoot, name, browser);
  const rows = (await context.accounts.list("socialAccounts")) as unknown as { id: string; platform?: string; accountName?: string }[];
  const found = rows.find((row) => String(row.platform ?? "").toUpperCase() === known.store && String(row.accountName ?? "").toLowerCase() === name.toLowerCase());
  const fields = { cookies: { ...cookies, ...(run?.refreshed ?? {}) }, sessionState: "loggedIn", sessionCheckedAt: now.toISOString() };
  if (found) await context.accounts.update("socialAccounts", found.id, fields as never);
  else await context.accounts.create("socialAccounts", { name, accountName: name, platform: known.store, ...fields } as never);
  return { signedIn: true, next: "none", accountId: connectionIdOf(platform, name), detail: `${name} is connected`, state: "signedIn" };
}
