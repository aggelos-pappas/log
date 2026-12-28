import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { ProgressLine, ToolResult } from "../../mcp/server/types.ts";
import type { LogMethods, ToolInputs, ToolName } from "./generated/methods.ts";

export const CLIENT_NAME = "logSdk";

export const CALL_TIMEOUT_MS = 15 * 60_000;

export const FOLLOW_WAIT_MS = 20_000;

export type LogConnection =
  | { env?: Readonly<Record<string, string>> }
  | { url: string; token?: string }
  | { transport: Transport };

export interface CallOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface FollowOptions extends CallOptions {
  onProgress?: (line: ProgressLine) => void;
}

export interface LogImage {
  data: string;
  mimeType: string;
}

export interface LogAnswer extends ToolResult {
  data: unknown;
  text: string;
  images: LogImage[];
}

export type Method<Name extends ToolName> =
  Record<string, never> extends ToolInputs[Name]
    ? (input?: ToolInputs[Name], options?: CallOptions) => Promise<LogAnswer>
    : (input: ToolInputs[Name], options?: CallOptions) => Promise<LogAnswer>;

export interface LogClient extends LogMethods {
  call: <Name extends ToolName>(tool: Name, input: ToolInputs[Name], options?: CallOptions) => Promise<LogAnswer>;
  play: (useCase: string, options?: CallOptions) => Promise<string>;
  finish: (answer: LogAnswer, options?: FollowOptions) => Promise<LogAnswer>;
  close: () => Promise<void>;
}
