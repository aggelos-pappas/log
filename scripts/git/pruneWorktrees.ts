import { spawnSync } from "node:child_process";
import { judgeWorktrees, removeWorktree, worktreeDeps } from "../../src/release/worktrees/index.ts";

const apply = process.argv.includes("--apply");
const quiet = process.argv.includes("--quiet");
const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", windowsHide: true });
if (top.status !== 0) process.exit(0);
const here = top.stdout.trim();
worktreeDeps.git(["fetch", "-q", "origin", "main"], here);

const verdicts = judgeWorktrees(here, here);
const finished = verdicts.filter((v) => v.remove);
const kept = verdicts.filter((v) => !v.remove);
const say = (line: string) => process.stdout.write(`${line}\n`);

if (!finished.length) {
  if (!quiet) say(`worktrees: nothing to remove. ${kept.length} kept: ${kept.map((v) => `${v.entry.path} (${v.why})`).join("; ")}`);
  process.exit(0);
}
if (!apply) {
  say(`worktrees: ${finished.length} whose work is done (run again with --apply to remove them):`);
  for (const v of finished) say(`  ${v.entry.path} [${v.entry.branch ?? "detached"}]: ${v.why}`);
  say(`kept ${kept.length}:`);
  for (const v of kept) say(`  ${v.entry.path} [${v.entry.branch ?? "detached"}]: ${v.why}`);
  process.exit(0);
}
let failed = 0;
for (const v of finished) {
  const done = removeWorktree(here, v);
  if (!done.removed) failed++;
  say(`${done.removed ? "removed" : "kept"} ${v.entry.path}: ${done.detail}${done.unlinked.length ? ` (unlinked ${done.unlinked.length} link(s) first)` : ""}`);
}
worktreeDeps.git(["worktree", "prune"], here);
if (!quiet || failed) say(`worktrees: removed ${finished.length - failed}, kept ${kept.length + failed}.`);
