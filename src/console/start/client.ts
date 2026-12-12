import { readProxyState, serverStampFile } from "../../mcp/freshness/index.ts";
import { liveMcpProcesses } from "../../mcp/processes/index.ts";
import { getState } from "../../storage/state/index.ts";
import { readConsoleAccounts } from "../connections/index.ts";
import { loadConsoleEvents } from "../events/index.ts";
import { consoleDbFound, consoleDbPath, processAlive } from "../store/index.ts";
import type { ConsoleMcpProcess, ConsoleStart } from "./types.ts";

type ServerStart = { pid?: number; startedAt?: string };

const emptyMcp = (): ConsoleStart["mcp"] => ({ running: false, pid: null, startedAt: null, processes: [], reloads: null, lastReloadAt: null, waitingOn: null, lastError: null });

function legacyProcesses(proxy: ReturnType<typeof readProxyState>): ConsoleMcpProcess[] {
  const found: ConsoleMcpProcess[] = [];
  const file = serverStampFile();
  const server = getState<ServerStart>("mcpServerStart", file, { legacyFile: file })?.body ?? null;
  if (server?.pid && processAlive(server.pid)) found.push({ pid: server.pid, role: "child", startedAt: server.startedAt ?? null, alive: true });
  if (proxy && processAlive(proxy.proxyPid)) found.push({ pid: proxy.proxyPid, role: "proxy", startedAt: null, alive: true });
  return found;
}

export function readMcpState(): ConsoleStart["mcp"] {
  const empty = emptyMcp();
  if (!consoleDbFound()) return empty;
  const proxy = readProxyState();
  const seen = { reloads: proxy?.reloads ?? null, lastReloadAt: proxy?.lastReloadAt ?? null, waitingOn: proxy?.waitingOn ?? null, lastError: proxy?.lastError ?? null };
  const byPid = new Map<number, ConsoleMcpProcess>();
  for (const each of [...liveMcpProcesses(), ...legacyProcesses(proxy)]) if (!byPid.has(each.pid)) byPid.set(each.pid, each);
  const processes = [...byPid.values()].sort((a, b) => a.pid - b.pid);
  if (!processes.length) return { ...empty, ...seen };
  return { running: true, pid: processes[0].pid, startedAt: processes.find((each) => each.startedAt)?.startedAt ?? null, processes, ...seen };
}

export function loadConsoleStart(): ConsoleStart {
  const found = consoleDbFound();
  const newest = found ? loadConsoleEvents({ pageSize: 1 }).events[0] : undefined;
  return {
    schemaVersion: 1,
    source: "local",
    generatedAt: new Date().toISOString(),
    database: { path: consoleDbPath(), found },
    mcp: readMcpState(),
    accounts: readConsoleAccounts().length,
    lastEventAt: newest ? new Date(newest.time).toISOString() : null,
  };
}
