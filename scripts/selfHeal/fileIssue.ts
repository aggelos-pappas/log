#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { logHome } from "../../src/config/logHome/index.ts";

export interface ShapedError {
  code: string;
  message: string;
  detail?: string;
  tool?: string;
  at?: string;
}

export function selfHealFile(): string {
  return process.env.LOG_SELF_HEAL_FILE || join(logHome(), "mcp", "selfHeal.jsonl");
}

export function recordShapedError(error: ShapedError): void {
  try {
    const file = selfHealFile();
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${JSON.stringify({ at: error.at ?? new Date().toISOString(), ...error })}\n`);
  } catch {
  }
}

export function pendingErrors(file = selfHealFile()): ShapedError[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as ShapedError];
      } catch {
        return [];
      }
    });
}

function gh(...args: string[]): string {
  return execFileSync("gh", args, { encoding: "utf8", windowsHide: true }).trim();
}

function bodyOf(error: ShapedError): string {
  return [
    `A shaped error came out of the log MCP process.`,
    "",
    `- code: \`${error.code}\``,
    error.tool ? `- tool: \`${error.tool}\`` : "",
    `- at: ${error.at ?? "unknown"}`,
    "",
    "```",
    error.message.slice(0, 2000),
    error.detail ? `\n${error.detail.slice(0, 4000)}` : "",
    "```",
    "",
    "Filed by `scripts/selfHeal/fileIssue.ts` from `~/.logCli/mcp/selfHeal.jsonl`.",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

export function fileIssues(errors: ShapedError[] = pendingErrors()): string[] {
  const filed: string[] = [];
  const seen = new Set<string>();
  for (const error of errors) {
    const key = `${error.code}|${error.message.slice(0, 120)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const title = `MCP error ${error.code}: ${error.message.split("\n")[0].slice(0, 70)}`;
    const body = bodyOf(error);
    const open = JSON.parse(gh("issue", "list", "--state", "open", "--search", `${error.code} in:title`, "--json", "number") as string) as { number: number }[];
    if (open.length) {
      gh("issue", "comment", String(open[0].number), "--body", body);
      filed.push(`commented on #${open[0].number}`);
      continue;
    }
    filed.push(gh("issue", "create", "--title", title, "--label", "bug", "--body", body));
  }
  return filed;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const fromStdin = args.includes("--stdin");
  const errors = fromStdin ? [JSON.parse(await Bun.stdin.text()) as ShapedError] : pendingErrors();
  for (const line of fileIssues(errors)) console.log(line);
  if (!fromStdin && !args.includes("--keep") && existsSync(selfHealFile())) writeFileSync(selfHealFile(), "");
}
