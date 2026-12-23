import { ensureDescriber } from "../../../inbox/watch/index.ts";
import { ensureGraphOwner, isInstalledCheckout, moveGraphOwner } from "../../../relate/owner/index.ts";
import { claimState } from "../../../storage/state/index.ts";
import { superviseWatchers } from "../client.ts";
import { KEEP_EVERY_MS, WATCHER_PLATFORMS } from "../types.ts";
import type { SuperviseDeps } from "../types.ts";
import { localSuperviseDeps } from "./supervise.ts";

const KEEPER_SCOPE = "watcherKeeper" as const;
const KEEPER_KEY = "local";
const LEASE_SLACK_MS = 5_000;

export interface KeepDeps {
  supervise: SuperviseDeps;
  installed: () => boolean;
  lease: () => boolean;
  describer: () => void;
  graph: () => void;
}

export function localKeepDeps(repo: string): KeepDeps {
  return {
    supervise: localSuperviseDeps(repo),
    installed: () => isInstalledCheckout(repo),
    lease: () => claimState(KEEPER_SCOPE, KEEPER_KEY, { by: process.pid }, KEEP_EVERY_MS - LEASE_SLACK_MS),
    describer: () => void ensureDescriber(repo),
    graph: () => {
      ensureGraphOwner(repo);
      void moveGraphOwner(repo).catch(() => {});
    },
  };
}

export interface Kept {
  started: string[];
  problems: string[];
}

export function keepWatchersOnce(deps: KeepDeps): Kept | null {
  if (process.env.LOG_INBOX_POLL === "off" || !deps.installed() || !deps.lease()) return null;
  const { supervise } = deps;
  const kept: Kept = { started: [], problems: [] };
  const attempt = (name: string, work: () => void) => {
    try {
      work();
    } catch (error) {
      kept.problems.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  for (const platform of WATCHER_PLATFORMS) attempt(platform, () => void kept.started.push(...superviseWatchers(supervise, { platform }).started));
  attempt("describer", deps.describer);
  attempt("graph", deps.graph);
  return kept;
}

export function keepWatchers(repo: string, everyMs: number = KEEP_EVERY_MS, deps: KeepDeps = localKeepDeps(repo), told: (line: string) => void = (line) => console.error(line)): () => void {
  const pass = () => {
    try {
      const kept = keepWatchersOnce(deps);
      if (kept?.started.length) told(`log: started ${kept.started.join(", ")}`);
      if (kept?.problems.length) told(`log: some watchers weren't checked (${kept.problems.join("; ")})`);
    } catch (error) {
      told(`log: the watcher check failed (${error instanceof Error ? error.message : String(error)})`);
    }
  };
  pass();
  const timer = setInterval(pass, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
