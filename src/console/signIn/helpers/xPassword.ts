import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logHome } from "../../../config/logHome/index.ts";

export type XLoginAnswer =
  | { ok: true; done: true; cookies: Record<string, string> }
  | { ok: true; done: false; challenge: string; prompt: string; state: unknown }
  | { ok: false; code: string; detail: string };

export type XLoginRunner = (spec: Record<string, unknown>) => Promise<XLoginAnswer>;

export interface HeldChallenge { account: string; platform: string; state: unknown; kind: string; expiresAt: number }

const SCRIPT = join(import.meta.dir, "..", "..", "..", "..", "python", "twitterApi", "login.py");
const HOLD_MS = 15 * 60 * 1000;

export function challengeRoot(env: Record<string, string | undefined> = process.env): string {
  return join(logHome(env), "signIn", "challenges");
}

function privateFile(path: string, text: string): void {
  writeFileSync(path, text, { encoding: "utf-8", mode: 0o600 });
  try { chmodSync(path, 0o600); } catch { return; }
}

export const runXLogin: XLoginRunner = (spec) => new Promise((resolve) => {
  const folder = join(tmpdir(), `logXLogin-${randomBytes(6).toString("hex")}`);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, "spec.json");
  privateFile(file, JSON.stringify(spec));
  const child = spawn(process.env.LOG_PYTHON || "python", [SCRIPT, file], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let out = "";
  child.stdout.on("data", (chunk) => { out += String(chunk); });
  const done = (answer: XLoginAnswer) => { rmSync(folder, { recursive: true, force: true }); resolve(answer); };
  const timer = setTimeout(() => { child.kill(); done({ ok: false, code: "signInRefused", detail: "X took too long to answer the sign-in" }); }, 90_000);
  child.on("close", () => {
    clearTimeout(timer);
    try { done(JSON.parse(out.trim().split("\n").pop() || "{}") as XLoginAnswer); } catch { done({ ok: false, code: "signInRefused", detail: "the sign-in did not answer" }); }
  });
});

export function holdChallenge(held: Omit<HeldChallenge, "expiresAt">, now = Date.now(), env: Record<string, string | undefined> = process.env): string {
  const root = challengeRoot(env);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const id = randomBytes(16).toString("hex");
  privateFile(join(root, `${id}.json`), JSON.stringify({ ...held, expiresAt: now + HOLD_MS }));
  return id;
}

export function takeChallenge(id: string, now = Date.now(), env: Record<string, string | undefined> = process.env): HeldChallenge | null {
  if (!/^[0-9a-f]{32}$/.test(id)) return null;
  const path = join(challengeRoot(env), `${id}.json`);
  if (!existsSync(path)) return null;
  const held = JSON.parse(readFileSync(path, "utf-8")) as HeldChallenge;
  rmSync(path, { force: true });
  return held.expiresAt > now ? held : null;
}

export function cookieText(cookies: Record<string, string>): string {
  return JSON.stringify(Object.entries(cookies).map(([name, value]) => ({ name, value, domain: ".x.com", path: "/" })));
}
