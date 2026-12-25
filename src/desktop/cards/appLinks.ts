import { spawnSync } from "node:child_process";

const appSchemes = ["discord:", "tg:"];
const askAgainMs = 5 * 60_000;
const known = new Map<string, { at: number; here: boolean }>();

function appHere(scheme: string): boolean {
  if (process.platform !== "win32") return process.platform === "darwin";
  const held = known.get(scheme);
  if (held && Date.now() - held.at < askAgainMs) return held.here;
  const here = spawnSync("reg.exe", ["query", `HKCR\\${scheme.slice(0, -1)}\\shell\\open\\command`, "/ve"], { stdio: "ignore", windowsHide: true, timeout: 3000 }).status === 0;
  known.set(scheme, { at: Date.now(), here });
  return here;
}

export function addressesOf(body: unknown): string[] {
  const { url, app } = (body ?? {}) as { url?: unknown; app?: unknown };
  const inApp = typeof app === "string" ? URL.parse(app) : null;
  const inBrowser = typeof url === "string" ? URL.parse(url) : null;
  return [...(inApp && appSchemes.includes(inApp.protocol) && appHere(inApp.protocol) ? [inApp.href] : []), ...(inBrowser?.protocol === "https:" ? [inBrowser.href] : [])];
}
