export interface WorktreeEntry {
  path: string;
  branch: string | null;
  head: string;
}

export interface WorktreeVerdict {
  entry: WorktreeEntry;
  remove: boolean;
  why: string;
}

export interface GitResult {
  status: number;
  stdout: string;
  stderr: string;
}

export interface WorktreeDeps {
  git: (args: string[], cwd: string) => GitResult;
  mergedPullHeads: (repo: string) => Map<string, number> | null;
  now: () => number;
}

export interface WorktreeRemoval {
  entry: WorktreeEntry;
  removed: boolean;
  unlinked: string[];
  detail: string;
}

export const MAIN_REF = "origin/main";

export const WORKTREE_NOTICE_AT = 3;

export const LINK_SCAN_DEPTH = 3;

export const RECENT_USE_HOURS = 12;
