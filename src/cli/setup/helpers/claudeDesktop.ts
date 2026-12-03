import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { SetupStep } from "./plan.ts";

export const CLAUDE_DESKTOP_SERVER = "logView";
export const CLAUDE_DESKTOP_CONFIG = "claude_desktop_config.json";
export const CLAUDE_DESKTOP_RESTART = "Quit Claude from its tray or menu bar icon and open it again, so the live browser card works in the Code tab.";

export interface ClaudeDesktopEntry {
  command: string;
  args: string[];
  env: Record<string, string>;
}

export interface ClaudeDesktopResult {
  paths: string[];
  changed: string[];
}

export const claudeDesktopDeps = {
  platform: (): NodeJS.Platform => process.platform,
  env: (): Record<string, string | undefined> => process.env,
  home: (): string => homedir(),
  exists: (path: string): boolean => existsSync(path),
  list: (dir: string): string[] => {
    try {
      return readdirSync(dir);
    } catch {
      return [];
    }
  },
  read: (path: string): string | null => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return null;
    }
  },
  write: (path: string, text: string): void => {
    const pending = `${path}.${process.pid}.tmp`;
    writeFileSync(pending, text);
    renameSync(pending, path);
  },
  backup: (path: string, now: Date): void => copyFileSync(path, `${path.replace(/\.json$/, "")}.backup-${now.toISOString().replace(/[:.]/g, "")}.json`),
  server: (): { command: string; args: string[] } | null => {
    const script = resolve(import.meta.dir, "..", "..", "..", "..", "bin", "logMcp.ts");
    return existsSync(script) ? { command: process.execPath, args: [script] } : null;
  },
};

export function claudeDesktopDirs(): string[] {
  const env = claudeDesktopDeps.env();
  const home = claudeDesktopDeps.home();
  const platform = claudeDesktopDeps.platform();
  const candidates: string[] = [];
  if (platform === "win32") {
    const local = env.LOCALAPPDATA ?? join(home, "AppData", "Local");
    const store = join(local, "Claude-Data");
    for (const name of claudeDesktopDeps.list(store)) if (name.startsWith("claude_")) candidates.push(join(store, name));
    candidates.push(join(env.APPDATA ?? join(home, "AppData", "Roaming"), "Claude"));
  } else if (platform === "darwin") {
    candidates.push(join(home, "Library", "Application Support", "Claude"));
  } else {
    candidates.push(join(env.XDG_CONFIG_HOME ?? join(home, ".config"), "Claude"));
  }
  return candidates.filter((dir) => claudeDesktopDeps.exists(dir) && !claudeDesktopDeps.list(dir).some((name) => name.startsWith(".user-data-left")));
}

function sameEntry(given: unknown, entry: ClaudeDesktopEntry): boolean {
  const row = given as Partial<ClaudeDesktopEntry> | null;
  return Boolean(row) && row!.command === entry.command && JSON.stringify(row!.args ?? []) === JSON.stringify(entry.args);
}

export function installClaudeDesktop(dryRun = false, now: Date = new Date()): ClaudeDesktopResult | null {
  const server = claudeDesktopDeps.server();
  if (!server) return null;
  const entry: ClaudeDesktopEntry = { ...server, env: {} };
  const paths: string[] = [];
  const changed: string[] = [];
  for (const dir of claudeDesktopDirs()) {
    const path = join(dir, CLAUDE_DESKTOP_CONFIG);
    paths.push(path);
    const text = claudeDesktopDeps.read(path);
    let config: Record<string, unknown> = {};
    if (text !== null && text.trim()) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
        config = parsed as Record<string, unknown>;
      } catch {
        continue;
      }
    }
    const servers = (config.mcpServers && typeof config.mcpServers === "object" ? config.mcpServers : {}) as Record<string, unknown>;
    if (sameEntry(servers[CLAUDE_DESKTOP_SERVER], entry)) continue;
    changed.push(path);
    if (dryRun) continue;
    if (text !== null) claudeDesktopDeps.backup(path, now);
    claudeDesktopDeps.write(path, `${JSON.stringify({ ...config, mcpServers: { ...servers, [CLAUDE_DESKTOP_SERVER]: entry } }, null, 2)}\n`);
  }
  return { paths, changed };
}

export function setupClaudeDesktopStep(result: ClaudeDesktopResult | null, dryRun: boolean): SetupStep | null {
  if (!result || !result.paths.length) return null;
  const where = result.paths.join(", ");
  if (!result.changed.length) return { id: "harness:claudeDesktop", kind: "agent", label: "Claude desktop", detail: `Already wired in ${where}`, done: true };
  if (dryRun) return { id: "harness:claudeDesktop", kind: "agent", label: "Claude desktop", detail: `Would add ${CLAUDE_DESKTOP_SERVER} to ${result.changed.join(", ")}`, done: false };
  return { id: "harness:claudeDesktop", kind: "human", label: "Claude desktop", detail: `Added ${CLAUDE_DESKTOP_SERVER} to ${result.changed.join(", ")}. ${CLAUDE_DESKTOP_RESTART}`, done: false };
}
