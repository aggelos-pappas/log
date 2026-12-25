import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appFolder } from "../app/index.ts";
import { logHome } from "../../config/logHome/index.ts";
import { killTree, processAlive } from "../../inbox/watch/index.ts";
import { deleteState, getState } from "../../storage/state/index.ts";
import { DESKTOP_SCOPE, type DesktopRun } from "./types.ts";

const runner = fileURLToPath(new URL("./run.ts", import.meta.url));
const startWaitMs = 20_000;
const builtEnding: Partial<Record<NodeJS.Platform, { folder: string; ending: string; bundles: string }>> = {
  win32: { folder: "nsis", ending: ".exe", bundles: "nsis" },
  darwin: { folder: "dmg", ending: ".dmg", bundles: "app,dmg" },
};

export const desktopHome = (): string => join(logHome(), "desktop");
const installersHome = (): string => join(desktopHome(), "installers");

export function installedApp(): string | null {
  const named = process.env.LOG_DESKTOP_APP;
  if (named) return existsSync(named) ? named : null;
  const places = process.platform === "win32" ? [join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "Log", "logDesktop.exe")] : process.platform === "darwin" ? ["/Applications/Log.app", join(homedir(), "Applications", "Log.app")] : [];
  return places.find((place) => existsSync(place)) ?? null;
}

export function newestInstaller(): string | null {
  const kind = builtEnding[process.platform];
  if (!kind || !existsSync(installersHome())) return null;
  const found = readdirSync(installersHome()).filter((file) => file.endsWith(kind.ending)).map((file) => join(installersHome(), file));
  return found.sort((left, right) => statSync(right).mtimeMs - statSync(left).mtimeMs)[0] ?? null;
}

export function tellApp(): void {
  mkdirSync(desktopHome(), { recursive: true });
  writeFileSync(join(desktopHome(), "host.json"), JSON.stringify({ bun: process.execPath, run: runner }, null, 2));
}

export function runningCards(): DesktopRun | null {
  const run = getState<DesktopRun>(DESKTOP_SCOPE, "run")?.body;
  return run && processAlive(run.pid) ? run : null;
}

export type BuildAnswer = { ok: true; installer: string } | { ok: false; error: "rustMissing" | "desktopPlatform" | "desktopBuildFailed"; detail: string };

export function buildApp(): BuildAnswer {
  const kind = builtEnding[process.platform];
  if (!kind) return { ok: false, error: "desktopPlatform", detail: "log's desktop app is made for Windows and macOS." };
  if (spawnSync("cargo", ["--version"], { stdio: "ignore", windowsHide: true }).error) return { ok: false, error: "rustMissing", detail: "Building the app needs Rust, which isn't installed. Get it from https://rustup.rs, then run this again." };
  const target = join(desktopHome(), "build");
  const built = spawnSync(process.execPath, ["x", "@tauri-apps/cli@2", "build", "--bundles", kind.bundles], { cwd: appFolder, encoding: "utf8", windowsHide: true, env: { ...process.env, CARGO_TARGET_DIR: target } });
  const made = join(target, "release", "bundle", kind.folder);
  const file = built.status === 0 && existsSync(made) ? readdirSync(made).find((name) => name.endsWith(kind.ending)) : undefined;
  if (!file) return { ok: false, error: "desktopBuildFailed", detail: (built.stderr || String(built.error ?? "")).trim().split("\n").slice(-12).join("\n") };
  mkdirSync(installersHome(), { recursive: true });
  const installer = join(installersHome(), file);
  cpSync(join(made, file), installer);
  rmSync(target, { recursive: true, force: true });
  return { ok: true, installer };
}

function launch(place: string): void {
  const [command, args] = process.platform === "darwin" ? ["open", [place]] : [process.env.ComSpec ?? "cmd.exe", ["/d", "/c", "start", "", place]];
  spawn(command as string, args as string[], { detached: true, stdio: "ignore", windowsHide: true }).unref();
}

export function openInstaller(installer: string): void {
  launch(installer);
}

export async function startCards(): Promise<DesktopRun | null> {
  const held = runningCards();
  if (held) return held;
  const place = installedApp();
  if (!place) return null;
  tellApp();
  launch(place);
  const until = Date.now() + startWaitMs;
  while (Date.now() < until) {
    await Bun.sleep(200);
    const run = runningCards();
    if (run) return run;
  }
  return null;
}

export function stopCards(): DesktopRun | null {
  const run = runningCards();
  if (run) killTree(processAlive(run.appPid) ? run.appPid : run.pid);
  deleteState(DESKTOP_SCOPE, "run");
  return run;
}
