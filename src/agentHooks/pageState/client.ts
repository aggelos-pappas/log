import { join } from "node:path";
import { readOpenBrowsers } from "../../browser/inspect/index.ts";
import { getState, putState } from "../../storage/state/index.ts";
import { sessionIdOf } from "../sessionOffsets/index.ts";
import type { HookEvent } from "../registry/types.ts";
import { drivingCallOf, hookReply, parseMemory, sessionScope } from "./index.ts";

function memoryPath(): string {
  return process.env.LOG_HOOK_MEMORY || join(process.env.USERPROFILE ?? process.env.HOME ?? ".", ".logCli", "runs", "inspect", "hookState.json");
}

export function pageStateTurn(event: HookEvent, raw: string): Record<string, unknown> | null {
  let input: { stop_hook_active?: boolean } = {};
  try {
    input = JSON.parse(raw || "{}");
  } catch {}
  const path = memoryPath();
  const session = sessionIdOf(raw);
  const browsers = readOpenBrowsers();
  const driversKey = `${path}#drivers`;
  const drivers = { ...(getState<Record<string, string>>("hookMemory", driversKey)?.body ?? {}) };
  const open = new Set(browsers.map((b) => b.account));
  for (const account of Object.keys(drivers)) if (!open.has(account)) delete drivers[account];
  const driven = drivingCallOf(raw, browsers);
  if (driven) drivers[driven] = session;
  putState("hookMemory", driversKey, drivers);
  const memoryKey = `${path}#${session}`;
  const kept = getState<unknown>("hookMemory", memoryKey);
  const memory = parseMemory(kept ? JSON.stringify(kept.body) : "");
  const { visible, driving } = sessionScope(browsers, drivers, session);
  const result = hookReply(event, visible, memory, input.stop_hook_active === true, driving);
  putState("hookMemory", memoryKey, result.memory);
  return result.output;
}
