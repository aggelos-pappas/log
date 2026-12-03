import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const git = (...args: string[]) => spawnSync("git", args, { windowsHide: true, encoding: "utf8" });

const samePath = (a: string, b: string) => {
  const norm = (p: string) => {
    const full = resolve(p).replaceAll("\\", "/").replace(/\/+$/, "");
    return process.platform === "win32" ? full.toLowerCase() : full;
  };
  return norm(a) === norm(b);
};

const refuse = (why: string): never => {
  process.stderr.write(`installHooks: ${why} Nothing was installed, so this checkout's git hooks aren't running.\n`);
  process.exit(1);
};

if (git("rev-parse", "--git-dir").status !== 0) process.exit(0);
git("config", "--local", "--unset", "core.hooksPath");
const env: NodeJS.ProcessEnv = { ...process.env };
const args = ["install"];
if (git("config", "--global", "core.hooksPath").stdout.trim()) {
  const commonDir = git("rev-parse", "--git-common-dir").stdout.trim();
  const ownHooks = resolve(commonDir, "hooks").replaceAll("\\", "/");
  const wrote = git("config", "--local", "core.hooksPath", ownHooks);
  if (wrote.status !== 0) refuse(`couldn't set core.hooksPath to ${ownHooks} in this checkout's git config (${wrote.stderr.trim() || `git exited ${wrote.status}`}).`);
  const effective = git("rev-parse", "--path-format=absolute", "--git-path", "hooks").stdout.trim();
  if (!effective || !samePath(effective, ownHooks)) refuse(`git still resolves hooks to ${effective || "nothing"}, not ${ownHooks} (a core.hooksPath in config.worktree or another scope wins). Remove that core.hooksPath and run it again.`);
  env["GIT_CONFIG_GLOBAL"] = "/dev/null";
  args.push("--force");
}
const installed = spawnSync("lefthook", args, { windowsHide: true, stdio: "inherit", env, shell: process.platform === "win32" });
if (installed.status !== 0) {
  process.stderr.write("installHooks: lefthook install failed, so this checkout's git hooks aren't running. Run `bunx lefthook install` and fix what it says.\n");
  process.exit(installed.status ?? 1);
}
