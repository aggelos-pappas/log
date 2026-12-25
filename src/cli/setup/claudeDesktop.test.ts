import { afterEach, describe, expect, test } from "bun:test";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { hermesHome } from "../../agentHooks/hermes/index.ts";
import { opencodeConfigDir } from "../../agentHooks/opencode/index.ts";
import { CLAUDE_DESKTOP_BACKUPS_KEPT, CLAUDE_DESKTOP_SERVER, claudeDesktopDeps, claudeDesktopDirs, claudeDesktopServer, installClaudeDesktop, mainCheckout, pruneClaudeDesktopBackups, setupClaudeDesktopStep } from "./helpers/index.ts";

const original = { ...claudeDesktopDeps };
afterEach(() => Object.assign(claudeDesktopDeps, original));

function stub(files: Record<string, string | null>, dirs: string[]): { written: Record<string, string>; backups: string[] } {
  const written: Record<string, string> = {};
  const backups: string[] = [];
  claudeDesktopDeps.platform = () => "win32";
  claudeDesktopDeps.env = () => ({ LOCALAPPDATA: "L", APPDATA: "R" });
  claudeDesktopDeps.home = () => "H";
  claudeDesktopDeps.list = (dir) => (dir.endsWith("Claude-Data") ? ["claude_store1", "other"] : []);
  claudeDesktopDeps.exists = (dir) => dirs.some((d) => dir.endsWith(d));
  claudeDesktopDeps.read = (path) => Object.entries(files).find(([key]) => path.endsWith(key))?.[1] ?? null;
  claudeDesktopDeps.write = (path, text) => void (written[path] = text);
  claudeDesktopDeps.backup = (path) => void backups.push(path);
  claudeDesktopDeps.server = () => ({ command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"] });
  return { written, backups };
}

describe("log setup puts the live browser card's server in Claude desktop's own config", () => {
  test("the Windows store copy's config gets logView, keeping what was there, with a backup first", () => {
    const { written, backups } = stub({ "claude_desktop_config.json": JSON.stringify({ preferences: { a: 1 } }) }, ["claude_store1"]);
    const result = installClaudeDesktop();
    expect(result?.changed.length).toBe(1);
    expect(backups.length).toBe(1);
    const saved = JSON.parse(Object.values(written)[0]);
    expect(saved.preferences).toEqual({ a: 1 });
    expect(saved.mcpServers[CLAUDE_DESKTOP_SERVER]).toEqual({ command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"], env: { LOG_MCP_TOOLS: "cards" } });
    expect(setupClaudeDesktopStep(result, false)?.detail).toContain("Quit Claude");
  });

  test("an entry already there is left alone, and nothing is written when Claude desktop isn't installed", () => {
    const entry = { mcpServers: { [CLAUDE_DESKTOP_SERVER]: { command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"], env: { LOG_MCP_TOOLS: "cards" } } } };
    const kept = stub({ "claude_desktop_config.json": JSON.stringify(entry) }, ["claude_store1"]);
    expect(installClaudeDesktop()?.changed).toEqual([]);
    expect(kept.written).toEqual({});
    const none = stub({}, []);
    expect(setupClaudeDesktopStep(installClaudeDesktop(), false)).toBeNull();
    expect(none.written).toEqual({});
  });

  test("an entry from before card-only mode gets the card-only setting, so Claude desktop lists log's catalog once (#377)", () => {
    const before = { mcpServers: { [CLAUDE_DESKTOP_SERVER]: { command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"], env: {} } } };
    const { written } = stub({ "claude_desktop_config.json": JSON.stringify(before) }, ["claude_store1"]);
    expect(installClaudeDesktop()?.changed.length).toBe(1);
    expect(JSON.parse(Object.values(written)[0]).mcpServers[CLAUDE_DESKTOP_SERVER].env).toEqual({ LOG_MCP_TOOLS: "cards" });
  });

  test("an entry that runs an installed copy of log is replaced with this checkout, so Claude never starts an older log", () => {
    const old = { mcpServers: { [CLAUDE_DESKTOP_SERVER]: { command: "C:/node_modules/.bin/logMcp.exe", args: [], env: {} } } };
    const { written } = stub({ "claude_desktop_config.json": JSON.stringify(old) }, ["claude_store1"]);
    expect(installClaudeDesktop()?.changed.length).toBe(1);
    expect(JSON.parse(Object.values(written)[0]).mcpServers[CLAUDE_DESKTOP_SERVER].args).toEqual(["C:/log/bin/logMcp.ts"]);
  });

  test("a config that isn't valid JSON is never overwritten, and a dry run writes nothing", () => {
    const broken = stub({ "claude_desktop_config.json": "{not json" }, ["claude_store1"]);
    expect(installClaudeDesktop()?.changed).toEqual([]);
    expect(broken.written).toEqual({});
    const dry = stub({ "claude_desktop_config.json": "{}" }, ["claude_store1"]);
    expect(installClaudeDesktop(true)?.changed.length).toBe(1);
    expect(dry.written).toEqual({});
  });

  test("setup run from a worktree points Claude desktop at the main checkout, so deleting the worktree never breaks logView", () => {
    const main = resolve("/", "repos", "log");
    const worktree = resolve("/", "Temp", "fiverrDocsWt");
    const gitDir = join(main, ".git", "worktrees", "fiverrDocsWt");
    const files: Record<string, string> = { [join(worktree, ".git")]: `gitdir: ${gitDir}\n`, [join(gitDir, "commondir")]: "../..\n" };
    claudeDesktopDeps.read = (path) => files[path] ?? null;
    claudeDesktopDeps.exists = (path) => path === join(main, "bin", "logMcp.ts") || path === join(worktree, "bin", "logMcp.ts");
    claudeDesktopDeps.checkout = () => worktree;
    claudeDesktopDeps.runtime = () => "C:/bun.exe";
    claudeDesktopDeps.installed = () => null;
    expect(mainCheckout(worktree)).toBe(main);
    expect(claudeDesktopServer()).toEqual({ command: "C:/bun.exe", args: [join(main, "bin", "logMcp.ts")] });
    expect(mainCheckout(main)).toBe(main);
  });

  test("a worktree whose main checkout has no logMcp.ts keeps its own, and a checkout without one gives nothing", () => {
    const worktree = resolve("/", "wt");
    const gitDir = resolve("/", "gone", ".git", "worktrees", "wt");
    claudeDesktopDeps.read = (path) => (path === join(worktree, ".git") ? `gitdir: ${gitDir}` : null);
    claudeDesktopDeps.exists = (path) => path === join(worktree, "bin", "logMcp.ts");
    claudeDesktopDeps.checkout = () => worktree;
    claudeDesktopDeps.runtime = () => "C:/bun.exe";
    claudeDesktopDeps.installed = () => null;
    expect(claudeDesktopServer()?.args).toEqual([join(worktree, "bin", "logMcp.ts")]);
    claudeDesktopDeps.exists = () => false;
    expect(claudeDesktopServer()).toBeNull();
  });

  test("setup run from any other copy of log points Claude desktop at the installed one, and at the copy only when none is installed", () => {
    const installed = join("C:", "repos", "log");
    const copy = join("C:", "Temp", "work");
    claudeDesktopDeps.read = () => null;
    claudeDesktopDeps.exists = (path) => path === join(installed, "bin", "logMcp.ts") || path === join(copy, "bin", "logMcp.ts");
    claudeDesktopDeps.checkout = () => copy;
    claudeDesktopDeps.runtime = () => "C:/bun.exe";
    claudeDesktopDeps.installed = () => installed;
    expect(claudeDesktopServer()?.args).toEqual([join(installed, "bin", "logMcp.ts")]);
    claudeDesktopDeps.installed = () => null;
    expect(claudeDesktopServer()?.args).toEqual([join(copy, "bin", "logMcp.ts")]);
  });

  test("a test run never sees the real settings of Claude, Hermes or OpenCode", () => {
    expect(claudeDesktopDirs()).toEqual([]);
    claudeDesktopDeps.exists = () => true;
    expect(claudeDesktopDirs()).toEqual([process.env.LOG_CLAUDE_DESKTOP_DIR!]);
    for (const dir of [...claudeDesktopDirs(), hermesHome(), opencodeConfigDir()]) {
      expect(dir.startsWith(process.env.TMPDIR!)).toBe(true);
      expect([join(homedir(), ".hermes"), join(homedir(), ".config", "opencode")]).not.toContain(dir);
    }
  });

  test("only the newest few of setup's own backups are kept, and hand-made copies are never removed", () => {
    const own = Array.from({ length: 8 }, (_, i) => `claude_desktop_config.backup-2026-12-0${i + 1}T000000000Z.json`);
    const removed: string[] = [];
    claudeDesktopDeps.list = () => [...own, "claude_desktop_config.backup-20261202.json", "claude_desktop_config.json", "claude_desktop_config.json.bak-20261204"];
    claudeDesktopDeps.remove = (path) => void removed.push(path);
    pruneClaudeDesktopBackups("D");
    expect(removed).toEqual(own.slice(0, own.length - CLAUDE_DESKTOP_BACKUPS_KEPT).map((name) => join("D", name)));
  });

  test("a folder Claude moved its data out of is skipped", () => {
    const moved = stub({ "claude_desktop_config.json": "{}" }, ["claude_store1", "R\Claude"]);
    claudeDesktopDeps.list = (dir) => (dir.endsWith("Claude-Data") ? ["claude_store1"] : dir.endsWith("Claude") ? [".user-data-left.claude_store1"] : []);
    expect(installClaudeDesktop()?.paths.every((path) => path.includes("claude_store1"))).toBe(true);
    expect(Object.keys(moved.written).length).toBe(1);
  });
});
