export interface ConsoleMcpProcess {
  pid: number;
  role: string;
  startedAt: string | null;
  alive: boolean;
}

export interface ConsoleMcpState {
  running: boolean;
  pid: number | null;
  startedAt: string | null;
  processes: ConsoleMcpProcess[];
  reloads: number | null;
  lastReloadAt: string | null;
  waitingOn: string | null;
  lastError: string | null;
}

export interface ConsoleStart {
  schemaVersion: 1;
  source: "local";
  generatedAt: string;
  database: { path: string; found: boolean };
  mcp: ConsoleMcpState;
  accounts: number;
  lastEventAt: string | null;
}
