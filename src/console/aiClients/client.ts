import { join } from "node:path";
import { homedir } from "node:os";
import { hermesHome } from "../../agentHooks/hermes/client.ts";
import { configPathIn, logMcpCommand, mergeConfig, opencodeConfigDir, PACKAGE_ROOT, SERVER } from "../../agentHooks/opencode/index.ts";
import { HARNESSES } from "../../agentHooks/harness/index.ts";
import { AI_CLIENTS } from "./types.ts";
import type { AiClientId, ConsoleAiClient, ConsoleAiClients } from "./types.ts";

export function shellWord(word: string): string {
  return /^[\w@%+=:,./\\-]+$/.test(word) ? word : `"${word.replace(/(["\\$`])/g, "\\$1")}"`;
}

export function harnessLabel(id: AiClientId): string {
  return HARNESSES.find((harness) => harness.id === id)?.label ?? id;
}

export function aiClientConfigs(server: readonly string[], opencodePath: string = configPathIn(opencodeConfigDir()), hermesPath: string = join(hermesHome(), "config.yaml"), grokPath: string = join(homedir(), ".grok", "config.toml"), antigravityPath: string = join(homedir(), ".gemini", "config", "mcp_config.json")): ConsoleAiClient[] {
  const [command, ...args] = server;
  const line = server.map(shellWord).join(" ");
  return [
    {
      id: "claudeCode",
      label: harnessLabel("claudeCode"),
      command: `claude mcp add ${SERVER} -- ${line}`,
      configPath: ".mcp.json in a project, or the user config `claude mcp add` writes",
      config: `${JSON.stringify({ mcpServers: { [SERVER]: { command, args } } }, null, 2)}\n`,
      note: "Run the command once, or put the JSON in a project's .mcp.json.",
    },
    {
      id: "codex",
      label: harnessLabel("codex"),
      command: `codex mcp add ${SERVER} -- ${line}`,
      configPath: "~/.codex/config.toml",
      config: `[mcp_servers.${SERVER}]\ncommand = ${JSON.stringify(command)}\nargs = [${args.map((arg) => JSON.stringify(arg)).join(", ")}]\n`,
      note: "Run the command once, or add the table to Codex's config.toml.",
    },
    {
      id: "opencode",
      label: harnessLabel("opencode"),
      command: null,
      configPath: opencodePath,
      config: mergeConfig("", [...server]).text,
      note: "`log launch --setup` writes this into opencode's config and copies log's hooks; or merge the mcp block yourself.",
    },
    {
      id: "hermes",
      label: harnessLabel("hermes"),
      command: `hermes mcp add ${SERVER} --command logMcp`,
      configPath: hermesPath,
      config: `mcp_servers:\n  ${SERVER}:\n    command: logMcp\n`,
      note: "Needs logMcp on the PATH. `log launch --setup` (pick Hermes) also installs log's Hermes plugin, then `hermes plugins enable log`; run /reload-mcp after a config change.",
    },
    {
      id: "grok",
      label: harnessLabel("grok"),
      command: `grok mcp add ${SERVER} -- ${line}`,
      configPath: grokPath,
      config: `[mcp_servers.${SERVER}]\ncommand = ${JSON.stringify(command)}\nargs = [${args.map((arg) => JSON.stringify(arg)).join(", ")}]\n`,
      note: "For Grok Build, xAI's Grok CLI. Run the command once, or add the table to Grok's config.toml; `grok mcp doctor log` checks it.",
    },
    {
      id: "antigravity",
      label: harnessLabel("antigravity"),
      command: `agy mcp add ${SERVER} -- ${line}`,
      configPath: antigravityPath,
      config: `${JSON.stringify({ mcpServers: { [SERVER]: { command, args, timeoutSeconds: 300 } } }, null, 2)}\n`,
      note: "Works in Antigravity App, CLI (agy) and IDE. Antigravity App draws log's MCP Apps inline in chat, in the side panel (log Overview, log Map) and full-page from Plugins in the sidebar.",
    },
  ];
}

export function loadConsoleAiClients(options: { client?: string; root?: string } = {}): ConsoleAiClients {
  const wanted = options.client?.trim();
  if (wanted && !(AI_CLIENTS as readonly string[]).includes(wanted)) throw new Error("consoleAiClientInvalid");
  const server = logMcpCommand(options.root ?? PACKAGE_ROOT);
  const clients = aiClientConfigs(server).filter((client) => !wanted || client.id === (wanted as AiClientId));
  return { schemaVersion: 1, source: "local", generatedAt: new Date().toISOString(), server, clients };
}
