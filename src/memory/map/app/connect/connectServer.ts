import { viewerState } from "../../../../browser/viewer/index.ts";
import { PLATFORM_LABELS, PLATFORMS } from "../../../../cli/runner/helpers/platforms.ts";
import type { Platform } from "../../../../cli/runner/helpers/platforms.ts";
import { readConnectionRows } from "../../../../console/connections/index.ts";
import type { ConnectionAccount } from "../../../../console/connections/index.ts";
import { sessionGate } from "../../../../platformKit/sessionCheck/index.ts";
import { logDbSignInStore } from "../../../../platformKit/signIn/helpers/index.ts";
import { watcherSignedOut } from "../../../../platformKit/watcher/index.ts";
import { CONNECT_ACCOUNT } from "./types.ts";
import type { ConnectAccount, ConnectNeed, ConnectStanding, ConnectView } from "./types.ts";

interface Going {
  step: ConnectView["step"];
  said: string | null;
}

const closedEveryMs = 5000;
const going = new Map<string, Going>();
const lastOpened = new Map<Platform, string>();
const keyOf = (platform: Platform, account: string): string => `${platform}:${account.toLowerCase()}`;

export const isPlatform = (name: string | null | undefined): name is Platform => (PLATFORMS as readonly string[]).includes(name ?? "");

const savedSince = ({ checkedAt, lastCheck }: ConnectionAccount): boolean => Boolean(checkedAt && lastCheck && Date.parse(checkedAt) > Date.parse(lastCheck.checkedAt));

function standingOf(account: ConnectionAccount): ConnectStanding {
  if (!sessionGate(account).ok) return "stopped";
  if ((account.lastCheck?.state === "signInNeeded" && !savedSince(account)) || account.state === "loggedOut" || account.status === "needsLogin" || watcherSignedOut(account.platform, account.name)) return "signedOut";
  return account.lastCheck?.state === "signedIn" || account.state === "loggedIn" ? "signedIn" : "unknown";
}

const rowsOn = (platform: Platform): ConnectionAccount[] => readConnectionRows().filter((row) => row.platform === platform && row.status !== "deactivated");
const accountOf = (row: ConnectionAccount): ConnectAccount => ({ account: row.name, standing: standingOf(row) });
const worstFirst: readonly ConnectStanding[] = ["signedOut", "stopped", "unknown", "signedIn"];

export function connectNeeds(): ConnectNeed[] {
  return readConnectionRows()
    .filter((row) => row.status !== "deactivated" && standingOf(row) === "signedOut")
    .map((row) => ({ ...accountOf(row), platform: row.platform, label: PLATFORM_LABELS[row.platform] }));
}

export const platformOfAccount = (account: string): Platform | null => readConnectionRows().find((row) => row.name.toLowerCase() === account.toLowerCase() && row.status !== "deactivated")?.platform ?? null;

export const isConnected = (platform: Platform): boolean => rowsOn(platform).length > 0;

async function stillOpen(platform: Platform): Promise<string | null> {
  const account = lastOpened.get(platform);
  if (!account) return null;
  if (going.get(keyOf(platform, account))?.step || (await viewerState(account)).generation) return account;
  lastOpened.delete(platform);
  return null;
}

export async function connectView(platform: Platform, named: string | null): Promise<ConnectView> {
  const asked = named ?? (await stillOpen(platform));
  const accounts = rowsOn(platform).map(accountOf).sort((left, right) => worstFirst.indexOf(left.standing) - worstFirst.indexOf(right.standing));
  const chosen = asked ? accounts.find(({ account }) => account.toLowerCase() === asked.toLowerCase()) : accounts[0];
  const account = chosen?.account ?? asked;
  const viewer = chosen ? await viewerState(chosen.account) : null;
  if (chosen && viewer?.phase === "browserMissing") settleClosed(platform, chosen.account);
  const now = account ? going.get(keyOf(platform, account)) : undefined;
  return {
    platform,
    label: PLATFORM_LABELS[platform],
    account,
    accounts,
    standing: chosen?.standing ?? null,
    step: now?.step ?? null,
    said: now?.said ?? null,
    browser: viewer?.generation ? { phase: viewer.phase, generation: viewer.generation, revision: viewer.revision, address: viewer.address, canInteract: viewer.canInteract, ownerDriven: viewer.ownerDriven === true, width: viewer.width, height: viewer.height, signIn: viewer.signIn ?? null } : null,
  };
}

function wordsOf(label: string, state: string, detail: string | null): string | null {
  if (state === "signedIn" || state === "waitingForOwner") return null;
  if (state === "stopped") return `${label} refused this account's last check, so log won't open it again until you say so in the chat.`;
  if (state === "signInNeeded") return `The page closed before you were signed in to ${label}, so nothing was saved. Sign in to open it again.`;
  return detail ?? `${label}'s browser didn't open.`;
}

function run(platform: Platform, account: string, step: "opening" | "finishing", work: () => Promise<{ state: string; detail: string | null } | null>): void {
  const key = keyOf(platform, account);
  if (going.get(key)?.step) return;
  going.set(key, { step, said: null });
  void work().then(
    (result) => going.set(key, { step: null, said: result ? wordsOf(PLATFORM_LABELS[platform], result.state, result.detail) : null }),
    (error: unknown) => going.set(key, { step: null, said: wordsOf(PLATFORM_LABELS[platform], "failed", error instanceof Error ? error.message.slice(0, 200) : null) }),
  );
}

function settleClosed(platform: Platform, account: string): void {
  const row = rowsOn(platform).find(({ name }) => name.toLowerCase() === account.toLowerCase());
  if (row && !going.get(keyOf(platform, account))?.step && logDbSignInStore().load(row.id)) finishConnect(platform, account);
}

function settleWhenClosed(platform: Platform, account: string): void {
  setTimeout(() => {
    void viewerState(account).then(({ phase }) => (phase === "browserMissing" ? settleClosed(platform, account) : settleWhenClosed(platform, account)));
  }, closedEveryMs).unref();
}

export function openConnect(platform: Platform, account: string): boolean {
  if (!CONNECT_ACCOUNT.test(account)) return false;
  lastOpened.set(platform, account);
  run(platform, account, "opening", async () => {
    const result = await (await import("../../../../console/signIn/index.ts")).signInConsoleAccount({ platform, method: "browser", account });
    if (result.state === "waitingForOwner") settleWhenClosed(platform, account);
    return result;
  });
  return true;
}

export function finishConnect(platform: Platform, account: string): boolean {
  const row = rowsOn(platform).find(({ name }) => name.toLowerCase() === account.toLowerCase());
  if (!row) return false;
  run(platform, account, "finishing", async () => (await import("../../../../console/signIn/index.ts")).finishConsoleSignIn(row));
  return true;
}
