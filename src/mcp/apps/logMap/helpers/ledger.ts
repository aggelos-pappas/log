import { LOG_MAP_LEDGER_ENV } from "../types.ts";

export function ledgerOn(env: Record<string, string | undefined> = process.env): boolean {
  return env[LOG_MAP_LEDGER_ENV]?.trim() === "1";
}
