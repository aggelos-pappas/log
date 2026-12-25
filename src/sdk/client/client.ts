import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { JobView } from "../../mcp/jobs/types.ts";
import type { ToolResult } from "../../mcp/server/types.ts";
import { METHODS } from "./generated/methods.ts";
import type { ToolName } from "./generated/methods.ts";
import { CALL_TIMEOUT_MS, CLIENT_NAME, FOLLOW_WAIT_MS } from "./types.ts";
import type { CallOptions, FollowOptions, LogAnswer, LogClient, LogConnection } from "./types.ts";

const SERVER = join(import.meta.dir, "..", "..", "..", "bin", "logMcp.ts");
const REFUSAL_CODE = /^([A-Za-z]\w*):/;

export class LogRefusal extends Error {
  constructor(
    readonly tool: string,
    readonly code: string,
    readonly answer: LogAnswer,
  ) {
    const said = answer.stderr || answer.text;
    super(said.includes(`${code}:`) ? said : `${code}: ${said}`);
    this.name = "LogRefusal";
  }
}

export class LogAnswerLost extends Error {
  constructor(
    readonly tool: string,
    cause: unknown,
  ) {
    super(`${tool}: no answer came back (${cause instanceof Error ? cause.message : String(cause)}). log may still have done it, so check before calling it again`, { cause });
    this.name = "LogAnswerLost";
  }
}

function transportOf(connection: LogConnection): Transport {
  if ("transport" in connection) return connection.transport;
  if ("url" in connection) return new StreamableHTTPClientTransport(new URL(connection.url), connection.token ? { requestInit: { headers: { Authorization: `Bearer ${connection.token}` } } } : {});
  const inherited = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  return new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { ...inherited, LOG_MCP_RELOAD: "off", ...("env" in connection ? connection.env : {}) }, stderr: "ignore" });
}

function withData(result: ToolResult, text: string, images: LogAnswer["images"]): LogAnswer {
  return { ...result, data: result.json ?? result.stdout, text, images };
}

export function answerOf(result: CallToolResult): LogAnswer {
  const text = result.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
  const images = result.content.flatMap((part) => (part.type === "image" ? [{ data: part.data, mimeType: part.mimeType }] : []));
  const structured = result.structuredContent as Partial<ToolResult> | undefined;
  if (typeof structured?.exit === "number") return withData(structured as ToolResult, text, images);
  const failed = result.isError === true;
  const bare: ToolResult = { exit: failed ? 1 : 0, ok: !failed, code: failed ? (REFUSAL_CODE.exec(text)?.[1] ?? "commandFailed") : null, platform: null, capability: null, stdout: failed ? "" : text, stderr: failed ? text : "", log: [], progress: [], browsers: [], next: null, needsOwner: null };
  return withData(bare, text, images);
}

export function accepted(tool: string, answer: LogAnswer): LogAnswer {
  if (answer.ok || answer.exit === -1) return answer;
  throw new LogRefusal(tool, answer.code ?? "commandFailed", answer);
}

export async function createLog(connection: LogConnection = {}): Promise<LogClient> {
  const mcp = new Client({ name: CLIENT_NAME, version: "1" });
  await mcp.connect(transportOf(connection));

  const send = async (tool: string, input: Record<string, unknown>, options: CallOptions = {}): Promise<LogAnswer> => {
    let result: CallToolResult;
    try {
      result = (await mcp.callTool({ name: tool, arguments: input }, CallToolResultSchema, { signal: options.signal, timeout: options.timeoutMs ?? CALL_TIMEOUT_MS })) as CallToolResult;
    } catch (error) {
      throw new LogAnswerLost(tool, error);
    }
    return accepted(tool, answerOf(result));
  };

  const call = (tool: ToolName, input: object = {}, options?: CallOptions) => send(tool, METHODS[tool].json ? { json: true, ...input } : { ...input }, options);

  const finish = async (answer: LogAnswer, options: FollowOptions = {}): Promise<LogAnswer> => {
    if (answer.exit !== -1 || !answer.job) return answer;
    const { id } = answer.job;
    let afterLine = answer.job.afterLine;
    for (;;) {
      const status = await call("jobStatus", { jobId: id, afterLine, waitMs: FOLLOW_WAIT_MS }, options);
      const { job } = status.data as { job: JobView };
      job.progress.forEach((line) => options.onProgress?.(line));
      afterLine = job.afterLine;
      if (job.status === "running") continue;
      if (!job.result) throw new LogAnswerLost(job.tool, `job ${id} is ${job.status}`);
      return accepted(job.tool, withData(job.result as unknown as ToolResult, job.text ?? "", []));
    }
  };

  const tree: Record<string, unknown> = {
    call,
    finish,
    play: async (useCase: string, options?: CallOptions) => (await send("getGuide", { useCase }, options)).text,
    close: () => mcp.close(),
  };
  const nested = (tool: ToolName) => Number(METHODS[tool].path.includes("."));
  for (const tool of (Object.keys(METHODS) as ToolName[]).sort((a, b) => nested(a) - nested(b))) {
    const [group, name] = METHODS[tool].path.split(".");
    const method = (input?: object, options?: CallOptions) => call(tool, input, options);
    if (name === undefined) tree[group] = method;
    else Object.defineProperty((tree[group] ??= {}), name, { value: method, enumerable: true });
  }
  return tree as unknown as LogClient;
}
