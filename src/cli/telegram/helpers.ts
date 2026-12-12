import { findTelegramAccount, telegramGate } from "../../telegram/account/session/index.ts";
import type { PlatformAccount, PlatformAnswer, PlatformEngineRun, PlatformEngineSpec } from "../../platformKit/session/index.ts";
import { JSON_FLAG, refuse } from "../runner/helpers/index.ts";
import type { CommandContext, CommandResult, FlagSpec } from "../runner/types.ts";

export const ACCOUNT_FLAG: FlagSpec = { name: "account", kind: "string", required: true, description: "The TELEGRAM socialAccount's accountName (its handle)" };
export const CHAT_FLAG: FlagSpec = { name: "chat", kind: "string", required: true, description: "The chat: its id from log telegram chats (channel:123, chat:123, user:123), an @username or t.me link, or its title as the owner says it" };
export const APPROVED_FLAG: FlagSpec = { name: "approvedBy", kind: "string", approval: true, description: "Who approved it: needed with --live (rule 8)" };
export const LIVE_FLAG: FlagSpec = { name: "live", kind: "boolean", live: true, description: "Do it on Telegram, only when the owner asked (rule 8); without it a dry run that only reads" };
export { JSON_FLAG };

export type Opened = { ok: true; account: PlatformAccount; direct: (spec: PlatformEngineSpec) => PlatformEngineRun } | { ok: false; result: CommandResult };

export async function openTelegram(context: CommandContext, name: string, ref: string): Promise<Opened> {
  const account = await findTelegramAccount(context.accounts, ref);
  const gate = telegramGate(account);
  if (!gate.ok) return { ok: false, result: refuse(name, gate.code === "accountDeactivated" ? "accountNotUsable" : gate.code, gate.detail) };
  const engine = context.directTelegram;
  if (!engine) return { ok: false, result: { code: 1, error: "commandFailed", stderr: `log ${name}: the direct-API engine isn't wired in this context` } };
  return { ok: true, account, direct: (spec) => engine(account, spec) };
}

export function engineJson(account: PlatformAccount, answer: PlatformAnswer, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ engine: "directApi", platform: "telegram", account: account.accountName, ...answer, ...extra }, null, 2);
}

const LOCAL_FAULTS = new Set(["UnicodeEncodeError", "UnicodeDecodeError", "UnicodeError", "TypeError", "KeyError", "AttributeError", "NameError", "IndexError", "ValueError", "AssertionError", "ImportError", "ModuleNotFoundError", "RecursionError", "ZeroDivisionError", "JSONDecodeError"]);

export function localFault(code: unknown): boolean {
  return typeof code === "string" && LOCAL_FAULTS.has(code);
}

export function failedLine(name: string, account: PlatformAccount, answer: PlatformAnswer): CommandResult {
  const candidates = (answer.candidates as { id: string; kind: string; title: string }[] | undefined) ?? [];
  const after = localFault(answer.code) ? "a fault in log's own process, not a platform answer, so it is not a rule-94 stop" : "Nothing is retried (rule 94)";
  return { code: 1, stdout: [`log ${name}: ${account.accountName}: ${answer.code}: ${answer.detail ?? ""}. ${after}.`, ...candidates.map((c) => `  ${c.id}  ${c.kind}  ${c.title}`)].join("\n") };
}

export function textOf(flags: Record<string, unknown>, name: string): string {
  const value = flags[name];
  return typeof value === "string" ? value.trim() : "";
}
