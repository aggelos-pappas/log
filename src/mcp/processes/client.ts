import { deleteState, listState, putState } from "../../storage/state/index.ts";
import { processAlive } from "../../console/store/index.ts";
import type { McpProcess, McpProcessRecord } from "./types.ts";

export const MCP_PROCESS_SCOPE = "mcpProcess";

export function recordMcpProcess(record: Omit<McpProcessRecord, "startedAt"> & { startedAt?: string }, now: Date = new Date()): McpProcessRecord {
  const full: McpProcessRecord = { ...record, startedAt: record.startedAt ?? now.toISOString() };
  try {
    putState(MCP_PROCESS_SCOPE, String(full.pid), full);
  } catch {}
  return full;
}

export function liveMcpProcesses(alive: (pid: unknown) => boolean = processAlive): McpProcess[] {
  const live: McpProcess[] = [];
  for (const row of listState<McpProcessRecord>(MCP_PROCESS_SCOPE)) {
    if (!alive(row.body.pid)) {
      try {
        deleteState(MCP_PROCESS_SCOPE, row.key);
      } catch {}
      continue;
    }
    live.push({ ...row.body, alive: true });
  }
  return live.sort((a, b) => a.pid - b.pid);
}
