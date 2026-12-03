import { afterEach, describe, expect, test } from "bun:test";
import { CLAUDE_DESKTOP_SERVER, claudeDesktopDeps, installClaudeDesktop, setupClaudeDesktopStep } from "./helpers/index.ts";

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
    expect(saved.mcpServers[CLAUDE_DESKTOP_SERVER]).toEqual({ command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"], env: {} });
    expect(setupClaudeDesktopStep(result, false)?.detail).toContain("Quit Claude");
  });

  test("an entry already there is left alone, and nothing is written when Claude desktop isn't installed", () => {
    const entry = { mcpServers: { [CLAUDE_DESKTOP_SERVER]: { command: "C:/bun.exe", args: ["C:/log/bin/logMcp.ts"], env: {} } } };
    const kept = stub({ "claude_desktop_config.json": JSON.stringify(entry) }, ["claude_store1"]);
    expect(installClaudeDesktop()?.changed).toEqual([]);
    expect(kept.written).toEqual({});
    const none = stub({}, []);
    expect(setupClaudeDesktopStep(installClaudeDesktop(), false)).toBeNull();
    expect(none.written).toEqual({});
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

  test("a folder Claude moved its data out of is skipped", () => {
    const moved = stub({ "claude_desktop_config.json": "{}" }, ["claude_store1", "R\Claude"]);
    claudeDesktopDeps.list = (dir) => (dir.endsWith("Claude-Data") ? ["claude_store1"] : dir.endsWith("Claude") ? [".user-data-left.claude_store1"] : []);
    expect(installClaudeDesktop()?.paths.every((path) => path.includes("claude_store1"))).toBe(true);
    expect(Object.keys(moved.written).length).toBe(1);
  });
});
