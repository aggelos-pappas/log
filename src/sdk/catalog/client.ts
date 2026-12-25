import { isPlatform, PLATFORMS } from "../../cli/runner/helpers/platforms.ts";
import type { Command } from "../../cli/runner/types.ts";
import type { FlowDefinition } from "../../browser/flow/index.ts";
import { commandTools, toolsFromCommands } from "../../mcp/server/helpers/toolsFromCommands.ts";
import { toolsFromFlows } from "../../mcp/server/helpers/toolsFromFlows.ts";
import type { LogTool } from "../../mcp/server/types.ts";
import { CLIENT_WORDS, CONFIRM_FIELD } from "./types.ts";
import type { FieldSchema, SdkMethod } from "./types.ts";

const IDENTIFIER = /^[a-z][a-zA-Z0-9]*$/;

const lowerFirst = (text: string): string => text[0].toLowerCase() + text.slice(1);

function platformPath(tool: string): [string, string] | null {
  const platform = PLATFORMS.find((name) => tool.startsWith(name) && /[A-Z]/.test(tool[name.length] ?? ""));
  return platform ? [platform, lowerFirst(tool.slice(platform.length))] : null;
}

function sharedPath(tool: string, command: Command): [string] | [string, string] {
  if (tool === command.name) return [tool];
  return [command.name, lowerFirst(tool.slice(command.name.length))];
}

function methodOf(tool: LogTool, path: SdkMethod["path"]): SdkMethod {
  const properties = tool.inputSchema.properties as Record<string, FieldSchema>;
  const required = tool.inputSchema.required ?? [];
  return { tool: tool.name, path, json: "json" in properties, live: CONFIRM_FIELD in properties, confirm: required.includes(CONFIRM_FIELD), properties, required };
}

export function pathProblems(methods: readonly SdkMethod[]): string[] {
  const seen = new Map<string, string>();
  return methods.flatMap(({ tool, path }) => {
    const at = path.join(".");
    const problems = path.filter((word) => !IDENTIFIER.test(word)).map((word) => `${tool}: ${word} is not a camelCase method name`);
    if ((CLIENT_WORDS as readonly string[]).includes(path[0])) problems.push(`${tool}: log.${path[0]} is the client's own method`);
    if (path.length === 1 && isPlatform(path[0])) problems.push(`${tool}: log.${path[0]} is a platform, not a method`);
    if (seen.has(at)) problems.push(`${tool} and ${seen.get(at)} are both log.${at}`);
    seen.set(at, tool);
    return problems;
  });
}

export function sdkMethods(commands: readonly Command[], flows: FlowDefinition[]): SdkMethod[] {
  const commandOf = new Map(commandTools(commands).map((entry) => [entry.tool, entry.command]));
  const methods = [
    ...toolsFromCommands(commands).map((tool) => methodOf(tool, platformPath(tool.name) ?? sharedPath(tool.name, commandOf.get(tool.name)!))),
    ...toolsFromFlows(flows).map((tool) => methodOf(tool, platformPath(tool.name) ?? [tool.name])),
  ];
  const problems = pathProblems(methods);
  if (problems.length) throw new Error(`sdkMethodsInvalid: ${problems.join("; ")}`);
  return methods.sort((a, b) => (a.tool < b.tool ? -1 : 1));
}

export function fieldType(field: FieldSchema): string {
  if (field.enum) return field.enum.map((value) => JSON.stringify(value)).join(" | ");
  switch (field.type) {
    case "string":
      return "string";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "array":
      return `readonly ${field.items?.enum ? `(${fieldType(field.items)})` : fieldType(field.items ?? {})}[]`;
    case "object":
      return "Readonly<Record<string, string>>";
    default:
      return "unknown";
  }
}

function inputType(method: SdkMethod): string {
  const fields = Object.entries(method.properties).map(([name, field]) => `${IDENTIFIER.test(name) ? name : JSON.stringify(name)}${method.required.includes(name) ? "" : "?"}: ${name === CONFIRM_FIELD && method.confirm ? "true" : fieldType(field)}`);
  return fields.length ? `{ ${fields.join("; ")} }` : "Record<string, never>";
}

function treeLines(methods: readonly SdkMethod[]): string[] {
  return [...new Set(methods.map((method) => method.path[0]))].sort().flatMap((name) => {
    const group = methods.filter((method) => method.path[0] === name);
    const own = group.find((method) => method.path.length === 1);
    const nested = group.filter((method) => method.path.length === 2);
    const call = own ? `Method<"${own.tool}">` : "";
    if (!nested.length) return [`  ${name}: ${call}`];
    return [`  ${name}: ${own ? `${call} & ` : ""}{`, ...nested.map((method) => `    ${method.path[1]}: Method<"${method.tool}">`), "  }"];
  });
}

export function methodsSource(methods: readonly SdkMethod[]): string {
  return [
    'import type { Method } from "../types.ts"',
    "",
    "export interface ToolInputs {",
    ...methods.map((method) => `  ${method.tool}: ${inputType(method)}`),
    "}",
    "",
    "export type ToolName = keyof ToolInputs",
    "",
    "export interface LogMethods {",
    ...treeLines(methods),
    "}",
    "",
    "export const METHODS: Readonly<Record<ToolName, { path: string; json: boolean; confirm: boolean }>> = {",
    ...methods.map((method) => `  ${method.tool}: { path: ${JSON.stringify(method.path.join("."))}, json: ${method.json}, confirm: ${method.confirm} },`),
    "}",
    "",
  ].join("\n");
}

export function methodsTable(methods: readonly SdkMethod[]): string {
  return [
    "structure SdkMethod where",
    "  tool : String",
    "  path : String",
    "  json : Bool",
    "  live : Bool",
    "  confirm : Bool",
    "deriving Repr, DecidableEq",
    "",
    "set_option maxRecDepth 100000 in",
    "def sdkMethods : List SdkMethod := [",
    methods.map((method) => `  ⟨${JSON.stringify(method.tool)}, ${JSON.stringify(method.path.join("."))}, ${method.json}, ${method.live}, ${method.confirm}⟩`).join(",\n"),
    "]",
    "",
  ].join("\n");
}
