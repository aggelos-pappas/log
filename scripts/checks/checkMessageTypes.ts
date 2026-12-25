import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PLATFORMS } from "../../src/cli/runner/helpers/platforms.ts";
import { piecesOf } from "../../src/platformKit/firstClass/index.ts";
import { loadPlatformMessages, MESSAGES_FILE, MESSAGES_GUIDE, messagesProblems } from "../../src/platformKit/messages/index.ts";
import type { PlatformMessages, ReaderAnswers } from "../../src/platformKit/messages/index.ts";

const root = join(import.meta.dir, "..", "..");

function python(): string {
  if (process.env.LOG_PYTHON) return process.env.LOG_PYTHON;
  const local = join(root, ".env.local");
  const line = existsSync(local) ? readFileSync(local, "utf8").split(/\r?\n/).find((one) => one.startsWith("LOG_PYTHON=")) : undefined;
  return line ? line.slice("LOG_PYTHON=".length).replace(/^"|"$/g, "") : "python";
}

export function readExamples(all: readonly PlatformMessages[]): ReaderAnswers {
  const input = JSON.stringify(Object.fromEntries(all.map((one) => [one.platform, Object.fromEntries(Object.entries(one.types).map(([name, type]) => [name, type.example]))])));
  const run = spawnSync(python(), [join(root, "python", "checks", "messageTypes.py")], { windowsHide: true, encoding: "utf8", input, maxBuffer: 32 * 1024 * 1024 });
  if (run.status !== 0) throw new Error(`python/checks/messageTypes.py failed: ${run.stderr || run.error?.message || "no answer"}`);
  return JSON.parse(run.stdout) as ReaderAnswers;
}

if (import.meta.main) {
  const problems: string[] = [];
  const loaded: PlatformMessages[] = [];
  for (const platform of PLATFORMS) {
    try {
      loaded.push(loadPlatformMessages(platform));
    } catch (error) {
      problems.push((error as Error).message);
    }
  }
  const answers = readExamples(loaded);
  for (const one of loaded) problems.push(...messagesProblems(one, answers, piecesOf(root, one.platform).messagesRead, root).map((problem) => `src/${one.platform}/${MESSAGES_FILE}: ${problem}`));
  if (problems.length) {
    console.error(`messageTypes: a platform's messages and its list don't agree (${MESSAGES_GUIDE}):\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
    process.exit(1);
  }
  const full = loaded.filter((one) => one.reads === "all");
  const ready = loaded.filter((one) => one.reads !== "all" && Object.keys(one.types).length > 0);
  const typesOf = (some: readonly PlatformMessages[]): number => some.reduce((sum, one) => sum + Object.keys(one.types).length, 0);
  console.log(`messageTypes: ${typesOf(full)} message types on ${full.length} platforms each read into the kind their list says; ${typesOf(ready)} more on ${ready.map((one) => one.platform).join(", ") || "none"} have a reader and a call order but no live reading yet; the other ${loaded.length - full.length - ready.length} say why they have none.`);
}
