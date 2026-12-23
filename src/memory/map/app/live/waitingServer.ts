import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const worker = fileURLToPath(new URL("./waitingWorker.ts", import.meta.url));
const freshMs = 60_000;
const longestMs = 30_000;
const run = promisify(execFile);
let read: { at: number; counts: Promise<Record<string, number>> } | null = null;

async function count(): Promise<Record<string, number>> {
  const { stdout } = await run(process.execPath, [worker], { timeout: longestMs, windowsHide: true });
  return JSON.parse(stdout) as Record<string, number>;
}

export function waitingCounts(): Promise<Record<string, number>> {
  if (read && Date.now() - read.at < freshMs) return read.counts;
  const counts = count();
  const mine = { at: Date.now(), counts };
  read = mine;
  counts.catch(() => {
    if (read === mine) read = null;
  });
  return counts;
}
