import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const [previous = "", , branchFlag = "1"] = process.argv.slice(2);
const fresh = /^0+$/.test(previous);
const top = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", windowsHide: true });
if (top.status !== 0) process.exit(0);
const here = top.stdout.trim();
if (!fresh || branchFlag !== "1" || existsSync(join(here, "node_modules")) || !existsSync(join(here, "bun.lock"))) process.exit(0);
process.stdout.write(`deps: a new checkout at ${here} has no node_modules, so bun install runs once now (the commit checks need it)\n`);
const install = spawnSync("bun", ["install", "--frozen-lockfile"], { cwd: here, stdio: "inherit", windowsHide: true });
if (install.status !== 0) process.stdout.write(`deps: bun install failed in ${here} (exit ${install.status}); run it there before committing\n`);
process.exit(0);
