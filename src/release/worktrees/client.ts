import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readlinkSync, rmdirSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { LINK_SCAN_DEPTH, MAIN_REF, RECENT_USE_HOURS, WORKTREE_NOTICE_AT } from "./types.ts";
import type { GitResult, WorktreeDeps, WorktreeEntry, WorktreeRemoval, WorktreeVerdict } from "./types.ts";

function run(command: string, args: string[], cwd: string): GitResult {
  const done = spawnSync(command, args, { cwd, encoding: "utf8", windowsHide: true, timeout: 60000, env: { ...process.env, GIT_CONFIG_COUNT: "0" } });
  return { status: done.status ?? 1, stdout: done.stdout ?? "", stderr: done.stderr ?? "" };
}

export const worktreeDeps: WorktreeDeps = {
  git: (args, cwd) => run("git", args, cwd),
  mergedPullHeads: (repo) => {
    const listed = run("gh", ["pr", "list", "--state", "merged", "--limit", "500", "--json", "number,headRefOid"], repo);
    if (listed.status !== 0) return null;
    try {
      const rows = JSON.parse(listed.stdout) as { number: number; headRefOid: string }[];
      return new Map(rows.map((row) => [row.headRefOid, row.number]));
    } catch {
      return null;
    }
  },
  now: () => Date.now(),
};

export function lastUsedMs(path: string, deps: WorktreeDeps = worktreeDeps): number | null {
  const moved = deps.git(["log", "-g", "-1", "--format=%ct", "HEAD"], path).stdout.trim();
  const times = moved && Number.isFinite(Number(moved)) ? [Number(moved) * 1000] : [];
  const gitDir = deps.git(["rev-parse", "--absolute-git-dir"], path).stdout.trim();
  for (const name of ["index", "HEAD"]) {
    try {
      if (gitDir) times.push(statSync(join(gitDir, name)).mtimeMs);
    } catch {
      continue;
    }
  }
  return times.length ? Math.max(...times) : null;
}

export function samePath(a: string, b: string): boolean {
  const norm = (p: string) => {
    const full = resolve(p).replaceAll("\\", "/").replace(/\/+$/, "");
    return process.platform === "win32" ? full.toLowerCase() : full;
  };
  return norm(a) === norm(b);
}

export function parseWorktrees(porcelain: string): WorktreeEntry[] {
  return porcelain.split(/\r?\n\r?\n/).map((block) => block.split(/\r?\n/)).flatMap((lines) => {
    const path = lines.find((line) => line.startsWith("worktree "))?.slice(9);
    if (!path) return [];
    const head = lines.find((line) => line.startsWith("HEAD "))?.slice(5) ?? "";
    const branch = lines.find((line) => line.startsWith("branch "))?.slice(7).replace(/^refs\/heads\//, "") ?? null;
    return [{ path, branch, head }];
  });
}

export function listWorktrees(repo: string, deps: WorktreeDeps = worktreeDeps): WorktreeEntry[] {
  const listed = deps.git(["worktree", "list", "--porcelain"], repo);
  return listed.status === 0 ? parseWorktrees(listed.stdout) : [];
}

export function judgeWorktrees(repo: string, current: string, deps: WorktreeDeps = worktreeDeps): WorktreeVerdict[] {
  const entries = listWorktrees(repo, deps);
  const merged = deps.mergedPullHeads(repo);
  return entries.map((entry, index): WorktreeVerdict => {
    if (index === 0) return { entry, remove: false, why: "the main checkout" };
    if (samePath(entry.path, current)) return { entry, remove: false, why: "the copy this runs from" };
    if (!existsSync(entry.path)) return { entry, remove: true, why: "its folder is already gone" };
    const status = deps.git(["status", "--porcelain"], entry.path);
    if (status.status !== 0) return { entry, remove: false, why: "git couldn't read it" };
    if (status.stdout.trim()) return { entry, remove: false, why: "it has unsaved changes" };
    const used = lastUsedMs(entry.path, deps);
    if (used !== null && deps.now() - used < RECENT_USE_HOURS * 3600000) return { entry, remove: false, why: `it was used in the last ${RECENT_USE_HOURS} hours, so a session may still be working there` };
    if (deps.git(["merge-base", "--is-ancestor", entry.head, MAIN_REF], repo).status === 0) return { entry, remove: true, why: "its work is already in main" };
    const pull = merged?.get(entry.head);
    if (pull) return { entry, remove: true, why: `its PR #${pull} was merged` };
    const upstream = deps.git(["rev-parse", "--abbrev-ref", "@{u}"], entry.path);
    if (upstream.status !== 0) return { entry, remove: false, why: "it has work that isn't on GitHub or in main" };
    const ahead = deps.git(["rev-list", "--count", "@{u}..HEAD"], entry.path).stdout.trim();
    return { entry, remove: false, why: ahead && ahead !== "0" ? `it has ${ahead} commit(s) that aren't on GitHub` : "its work is on GitHub but not in main yet" };
  });
}

function isLink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

export function linksInside(root: string, depth = LINK_SCAN_DEPTH): string[] {
  const found: string[] = [];
  const walk = (dir: string, left: number) => {
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of names) {
      if (name === ".git") continue;
      const path = join(dir, name);
      if (isLink(path)) {
        found.push(path);
        continue;
      }
      if (left > 1 && name !== "node_modules") {
        try {
          if (lstatSync(path).isDirectory()) walk(path, left - 1);
        } catch {
          continue;
        }
      }
    }
  };
  walk(root, depth);
  return found;
}

export function unlinkOnly(path: string): void {
  const target = (() => {
    try {
      return readlinkSync(path);
    } catch {
      return null;
    }
  })();
  try {
    rmdirSync(path);
  } catch {
    unlinkSync(path);
  }
  if (isLink(path) || existsSync(path)) throw new Error(`the link ${path} is still there`);
  if (target && !existsSync(target)) throw new Error(`${target} went missing after unlinking ${path}`);
}

export function removeWorktree(repo: string, verdict: WorktreeVerdict, deps: WorktreeDeps = worktreeDeps): WorktreeRemoval {
  const { entry } = verdict;
  if (!existsSync(entry.path)) {
    deps.git(["worktree", "prune"], repo);
    return { entry, removed: true, unlinked: [], detail: "its folder was already gone; git forgot it" };
  }
  const unlinked: string[] = [];
  try {
    for (const link of linksInside(entry.path)) {
      unlinkOnly(link);
      unlinked.push(link);
    }
  } catch (error) {
    return { entry, removed: false, unlinked, detail: `kept: ${error instanceof Error ? error.message : String(error)}` };
  }
  const removed = deps.git(["worktree", "remove", entry.path], repo);
  if (removed.status !== 0) return { entry, removed: false, unlinked, detail: `git refused: ${removed.stderr.trim().split(/\r?\n/).pop() ?? "no reason given"}` };
  return { entry, removed: true, unlinked, detail: verdict.why };
}

export function extraWorktreeCount(repo: string, deps: WorktreeDeps = worktreeDeps): number {
  return Math.max(0, listWorktrees(repo, deps).length - 1);
}

export function worktreeNotice(count: number): string | null {
  if (count < WORKTREE_NOTICE_AT) return null;
  return `${count} copies of the repo (git worktrees) sit beside the main checkout. \`bun run worktrees:prune\` lists the ones whose work is already in main, and \`bun run worktrees:prune --apply\` removes them safely (links inside are unlinked first, copies with unsaved or unmerged work are kept).`;
}
