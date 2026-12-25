import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { installedRoot } from "../../../release/installed/index.ts";
import type { SetupStep } from "./plan.ts";

export const CLAUDE_DESKTOP_SERVER = "logView";
export const CLAUDE_DESKTOP_CONFIG = "claude_desktop_config.json";
export const CLAUDE_DESKTOP_ENV: Record<string, string> = { LOG_MCP_TOOLS: "cards" };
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
  remove: (path: string): void => {
    try {
      unlinkSync(path);
    } catch {}
  },
  checkout: (): string => resolve(import.meta.dir, "..", "..", "..", ".."),
  installed: (): string | null => installedRoot(),
  runtime: (): string => process.execPath,
  server: (): { command: string; args: string[] } | null => claudeDesktopServer(),
};

export const CLAUDE_DESKTOP_BACKUPS_KEPT = 5;
const OWN_BACKUP = /^claude_desktop_config\.backup-\d{4}-\d{2}-\d{2}T\d+Z\.json$/;

export function mainCheckout(root: string): string {
  const pointer = claudeDesktopDeps.read(join(root, ".git"))?.match(/^gitdir:\s*(.+)$/m)?.[1]?.trim();
  if (!pointer) return root;
  const gitDir = resolve(root, pointer);
  const common = claudeDesktopDeps.read(join(gitDir, "commondir"))?.trim();
  const commonDir = common ? resolve(gitDir, common) : resolve(gitDir, "..", "..");
  return basename(commonDir) === ".git" ? dirname(commonDir) : root;
}

export function claudeDesktopServer(): { command: string; args: string[] } | null {
  const root = claudeDesktopDeps.checkout();
  const installed = claudeDesktopDeps.installed();
  for (const dir of new Set([...(installed ? [installed] : []), mainCheckout(root), root])) {
    const script = join(dir, "bin", "logMcp.ts");
    if (claudeDesktopDeps.exists(script)) return { command: claudeDesktopDeps.runtime(), args: [script] };
  }
  return null;
}

export function pruneClaudeDesktopBackups(dir: string): void {
  const own = claudeDesktopDeps.list(dir).filter((name) => OWN_BACKUP.test(name)).sort();
  for (const name of own.slice(0, Math.max(0, own.length - CLAUDE_DESKTOP_BACKUPS_KEPT))) claudeDesktopDeps.remove(join(dir, name));
}

export function claudeDesktopDirs(): string[] {
  const env = claudeDesktopDeps.env();
  if (env.LOG_CLAUDE_DESKTOP_DIR) return [env.LOG_CLAUDE_DESKTOP_DIR].filter((dir) => claudeDesktopDeps.exists(dir));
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
  return Boolean(row) && row!.command === entry.command && JSON.stringify(row!.args ?? []) === JSON.stringify(entry.args) && JSON.stringify(row!.env ?? {}) === JSON.stringify(entry.env);
}

export function installClaudeDesktop(dryRun = false, now: Date = new Date()): ClaudeDesktopResult | null {
  const server = claudeDesktopDeps.server();
  if (!server) return null;
  const entry: ClaudeDesktopEntry = { ...server, env: { ...CLAUDE_DESKTOP_ENV } };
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
    if (text !== null) {
      claudeDesktopDeps.backup(path, now);
      pruneClaudeDesktopBackups(dir);
    }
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
