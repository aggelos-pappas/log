export type McpProcessRole = "proxy" | "child" | "http";

export interface McpProcessRecord {
  pid: number;
  parentPid: number | null;
  role: McpProcessRole;
  startedAt: string;
  root: string | null;
}

export interface McpProcess extends McpProcessRecord {
  alive: boolean;
}
