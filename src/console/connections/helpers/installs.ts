import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, normalize } from "node:path";
import { bravePath, bravePathCandidates } from "../../../browser/brave/client.ts";
import { camouwolfPath } from "../../../browser/camouwolf/client.ts";
import { CAMOUWOLF_PATH_ENV } from "../../../browser/camouwolf/types.ts";
import type { BrowserDriverName } from "../../../browser/driver/index.ts";
import type { BrowserInstall } from "../types.ts";

type Env = Record<string, string | undefined>;

export interface InstallDeps {
  platform: string;
  env: Env;
  home: string;
  exists: (path: string) => boolean;
  read: (path: string) => string | null;
  list: (path: string) => string[];
}

export const installDeps: InstallDeps = {
  platform: process.platform,
  env: process.env,
  home: homedir(),
  exists: existsSync,
  read: (path) => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return null;
    }
  },
  list: (path) => {
    try {
      return readdirSync(path);
    } catch {
      return [];
    }
  },
};

export function camoufoxCacheDir(deps: Pick<InstallDeps, "platform" | "env" | "home">): string {
  if (deps.platform === "win32") return join(deps.env.LOCALAPPDATA || join(deps.home, "AppData", "Local"), "camoufox", "camoufox", "Cache");
  if (deps.platform === "darwin") return join(deps.home, "Library", "Caches", "camoufox");
  return join(deps.env.XDG_CACHE_HOME || join(deps.home, ".cache"), "camoufox");
}

export function camoufoxInstall(deps: InstallDeps): BrowserInstall {
  const cache = camoufoxCacheDir(deps);
  const text = deps.read(join(cache, "config.json"));
  let config: { active_version?: unknown; pinned?: unknown } = {};
  try {
    config = text ? JSON.parse(text) : {};
  } catch {
    config = {};
  }
  const active = typeof config.active_version === "string" ? join(cache, config.active_version) : null;
  if (!active || !deps.exists(active)) return { installed: false, version: null, location: null, note: `Not found in ${cache}` };
  const version = typeof config.pinned === "string" ? config.pinned : basename(active);
  return { installed: true, version, location: active, note: null };
}

export function braveInstall(deps: InstallDeps): BrowserInstall {
  if (!bravePathCandidates(deps.platform, deps.env, deps.home).length) return { installed: null, version: null, location: null, note: "log doesn't know where Brave installs on this system" };
  const found = bravePath(deps.platform, deps.env, deps.home, deps.exists);
  if (!found) return { installed: false, version: null, location: null, note: "Not found where Brave installs" };
  const folder = join(found, "..");
  const version = deps.list(folder).find((name) => /^\d+(\.\d+){2,}$/.test(name)) ?? null;
  return { installed: true, version, location: normalize(found), note: null };
}

export function camouwolfInstall(deps: InstallDeps): BrowserInstall {
  const found = camouwolfPath(deps.env, deps.exists);
  if (found) return { installed: true, version: null, location: found, note: null };
  const own = deps.env[CAMOUWOLF_PATH_ENV]?.trim();
  return { installed: false, version: null, location: null, note: own ? `Nothing at ${CAMOUWOLF_PATH_ENV} (${own})` : "Its path isn't saved yet" };
}

export function adsPowerInstallDirs(deps: Pick<InstallDeps, "platform" | "env" | "home">): string[] {
  if (deps.platform !== "win32") return [];
  return [join(deps.env.PROGRAMFILES || "C:\\Program Files", "AdsPower Global"), join(deps.env.LOCALAPPDATA || join(deps.home, "AppData", "Local"), "Programs", "AdsPower Global")];
}

export function adsPowerInstall(deps: InstallDeps): BrowserInstall {
  const dirs = adsPowerInstallDirs(deps);
  if (!dirs.length) return { installed: null, version: null, location: null, note: "log doesn't know where AdsPower installs on this system" };
  for (const dir of dirs) {
    const exe = deps.list(dir).find((name) => /\.exe$/i.test(name));
    if (exe) return { installed: true, version: null, location: join(dir, exe), note: null };
  }
  return { installed: false, version: null, location: null, note: "Not found where AdsPower installs" };
}

export const BROWSER_INSTALLS: Readonly<Record<BrowserDriverName, (deps: InstallDeps) => BrowserInstall>> = {
  camoufox: camoufoxInstall,
  adsPower: adsPowerInstall,
  brave: braveInstall,
  camouwolf: camouwolfInstall,
};

export function browserInstall(name: BrowserDriverName, deps: InstallDeps = installDeps): BrowserInstall {
  return BROWSER_INSTALLS[name](deps);
}
