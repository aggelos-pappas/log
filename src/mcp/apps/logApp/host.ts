import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { settleLocation } from "../browserView/index.ts";
import { codeStampWatcher } from "../../freshness/index.ts";
import { parseEnvText } from "../../server/helpers/index.ts";
import { answerAppRequest, warmApps } from "./client.ts";
import type { LogAppDeps, LogAppRequest } from "./types.ts";

const CODE_CHECK_MS = 5000;

export interface AppHostOptions {
  root: string;
  input?: NodeJS.ReadableStream;
  write?: (line: unknown) => void;
  exit?: (code: number) => void;
  chdir?: boolean;
  redirectConsole?: boolean;
  warm?: boolean;
  deps?: LogAppDeps;
}

export interface AppHostHandle {
  done: Promise<number>;
}

export function runAppHost(options: AppHostOptions): AppHostHandle {
  const { root } = options;
  const write = options.write ?? ((line: unknown) => process.stdout.write(`${JSON.stringify(line)}\n`));
  if (options.chdir) process.chdir(root);
  const envPath = join(root, ".env.local");
  if (existsSync(envPath)) for (const [key, value] of Object.entries(parseEnvText(readFileSync(envPath, "utf8")))) process.env[key] ??= value;
  const logged = console.log;
  if (options.redirectConsole !== false) console.log = console.error;
  settleLocation("local");

  let inFlight = 0;
  let closed = false;
  let finished = false;
  let lines: ReturnType<typeof createInterface> | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  const code = codeStampWatcher(root);

  const done = new Promise<number>((resolve) => {
    const finish = (status: number) => {
      if (finished) return;
      finished = true;
      if (timer) clearInterval(timer);
      code.close();
      if (options.redirectConsole !== false) console.log = logged;
      lines?.close();
      resolve(status);
      options.exit?.(status);
    };

    timer = setInterval(() => {
      if (inFlight === 0 && code.refresh()) finish(0);
    }, CODE_CHECK_MS);

    lines = createInterface({ input: options.input ?? process.stdin });
    lines.on("line", (line) => {
      let request: (LogAppRequest & { id?: unknown }) | null = null;
      try {
        request = JSON.parse(line) as LogAppRequest & { id?: unknown };
      } catch {
        return;
      }
      const id = request.id;
      inFlight++;
      void answerAppRequest(request, options.deps)
        .then((answer) => write({ id, ...answer }))
        .catch((error: unknown) => write({ id, ok: false, error: "logAppUnknown", message: String(error) }))
        .finally(() => {
          inFlight--;
          if (closed && inFlight === 0) finish(0);
        });
    });
    lines.on("close", () => {
      closed = true;
      if (inFlight === 0) finish(0);
    });

    write({ id: null, ok: true, ready: true });
    if (options.warm !== false) void warmApps(options.deps).catch(() => null);
  });

  return { done };
}
