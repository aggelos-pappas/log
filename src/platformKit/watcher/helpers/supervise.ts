import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { platformStateRoot, twitterStateRoot } from "../../../directApi/engine/index.ts";
import { replaceHungOwners } from "../../../inbox/relay/index.ts";
import { runsOldCode, coolingDown, ensureLiveWatchers, stopStaleWatchers, twitterAccounts } from "../../../inbox/watch/index.ts";
import { claimState, deleteState, getState } from "../../../storage/state/index.ts";
import { restartWaits, startWatcher, superviseWatchers, watcherHeld } from "../client.ts";
import type { SuperviseDeps, WatcherPlatform, WatcherSupervision } from "../types.ts";

export function stateRootOf(platform: WatcherPlatform): string {
  return platform === "twitter" ? twitterStateRoot() : platformStateRoot(platform);
}

export function signedInAccounts(platform: WatcherPlatform): string[] {
  return twitterAccounts(stateRootOf(platform));
}

export function liveRepoOf(repo: string): string {
  const marker = join(repo, ".git");
  if (!existsSync(marker) || statSync(marker).isDirectory()) return repo;
  const gitdir = /^gitdir:\s*(.+?)\s*$/m.exec(readFileSync(marker, "utf8"))?.[1];
  if (!gitdir) return repo;
  const parts = gitdir.replace(/\\/g, "/").split("/");
  const at = parts.lastIndexOf("worktrees");
  if (at < 1 || parts[at - 1] !== ".git") return repo;
  const main = parts.slice(0, at - 1).join("/");
  return existsSync(join(main, "bin", "log.ts")) ? main : repo;
}

const TURN_SCOPE = "watcherTurn" as const;
const TURN_MS = 30_000;
const TURN_ASKED_WAIT_MS = 10_000;
const TURN_POLL_MS = 100;

export function takeWatcherTurn(platform: WatcherPlatform, waitMs = 0): (() => void) | null {
  const by = `${process.pid}.${crypto.randomUUID()}`;
  const until = Date.now() + waitMs;
  while (!claimState(TURN_SCOPE, platform, { by }, TURN_MS)) {
    if (Date.now() >= until) return null;
    Bun.sleepSync(TURN_POLL_MS);
  }
  return () => {
    if (getState<{ by?: string }>(TURN_SCOPE, platform, {})?.body.by === by) deleteState(TURN_SCOPE, platform);
  };
}

export function localSuperviseDeps(given: string, asked = false): SuperviseDeps {
  const repo = liveRepoOf(given);
  return {
    accounts: signedInAccounts,
    coolingDown: (platform, account) => coolingDown(stateRootOf(platform), account) || (!asked && restartWaits(platform, account)),
    start: (platform, account) => startWatcher(platform, account, repo),
    replaceHung: (platform, accounts) => replaceHungOwners(platform, accounts),
    stopStale: (platform, accounts) => stopStaleWatchers(platform, accounts, asked ? runsOldCode(repo, platform, new Date(), 0, 0) : runsOldCode(repo, platform)),
    ensure: (platform, accounts, start) => ensureLiveWatchers(platform, accounts, start),
    held: (platform, account) => watcherHeld(platform, account),
    takeTurn: (platform) => takeWatcherTurn(platform, asked ? TURN_ASKED_WAIT_MS : 0),
  };
}

export function superviseLocalWatchers(repo: string, filter: { platform?: WatcherPlatform; account?: string } = {}, asked = false): WatcherSupervision {
  return superviseWatchers(localSuperviseDeps(repo, asked), filter);
}
