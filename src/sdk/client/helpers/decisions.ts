export interface MethodRow {
  tool: string;
  json: boolean;
  confirm: boolean;
}

export type CallRequest = { kind: "send"; tool: string; fields: string[] } | { kind: "unconfirmed"; tool: string };

export function requestOf(row: MethodRow, given: string[], confirmed: boolean): CallRequest {
  if (row.confirm && !confirmed) return { kind: "unconfirmed", tool: row.tool };
  if (row.json && !given.includes("json")) return { kind: "send", tool: row.tool, fields: ["json", ...given] };
  return { kind: "send", tool: row.tool, fields: given };
}

export interface Outcome {
  exit: number;
  ok: boolean;
  isError: boolean;
  hasJob: boolean;
  code: string;
}

export type Verdict = { kind: "finished" } | { kind: "running" } | { kind: "refused"; code: string };

export function verdictOf(outcome: Outcome): Verdict {
  if (outcome.ok && outcome.exit === 0 && !outcome.isError) return { kind: "finished" };
  if (outcome.exit === -1 && outcome.hasJob && !outcome.isError) return { kind: "running" };
  return { kind: "refused", code: outcome.code === "" ? "commandFailed" : outcome.code };
}

export interface RunView {
  id: string;
  status: string;
  hasResult: boolean;
  afterLine: number;
}

export type RunStep = { kind: "wait"; afterLine: number } | { kind: "finished" } | { kind: "refused"; code: string } | { kind: "lost"; why: string };

export function runStepOf(id: string, view: RunView, result: Verdict): RunStep {
  if (view.id !== id) return { kind: "lost", why: "answered about another run" };
  if (view.status === "running") return { kind: "wait", afterLine: view.afterLine };
  if (!view.hasResult) return { kind: "lost", why: view.status };
  if (result.kind === "refused") return { code: result.code, kind: "refused" };
  if (result.kind === "running") return { kind: "lost", why: "ended with no result of its own" };
  if (view.status !== "completed") return { kind: "lost", why: view.status };
  return { kind: "finished" };
}
