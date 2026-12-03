import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const git = (...args: string[]) => spawnSync("git", args, { windowsHide: true, encoding: "utf8" });

if (git("rev-parse", "--git-dir").status !== 0) process.exit(0);
git("config", "--local", "--unset", "core.hooksPath");
const lefthookArgs = ["install"];
if (git("config", "--global", "core.hooksPath").stdout.trim()) {
  const commonDir = git("rev-parse", "--git-common-dir").stdout.trim();
  git("config", "--local", "core.hooksPath", resolve(commonDir, "hooks").replaceAll("\\", "/"));
  lefthookArgs.push("--force");
}
const installed = spawnSync("lefthook", lefthookArgs, { windowsHide: true, stdio: "inherit", shell: process.platform === "win32" });
if (installed.status !== 0) {
  process.stderr.write("installHooks: lefthook install failed, so this checkout's git hooks aren't running. Run `bunx lefthook install` and fix what it says.\n");
  process.exit(installed.status ?? 1);
}
