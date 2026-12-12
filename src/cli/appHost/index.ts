import { join } from "node:path";
import { runAppHost } from "../../mcp/apps/logApp/index.ts";
import { parseArgs, parserSpecOf, refuseInput } from "../runner/helpers/index.ts";
import type { Command, CommandInput, CommandResult } from "../runner/types.ts";

export const APP_HOST_USAGE = [
  "Usage: log appHost",
  "Runs log's app host: it reads one JSON request per line on stdin (a view's resource, a tool's result or a view's tool call) and writes one JSON answer per line on stdout, after warming log's own views. Hermes Desktop's plugin starts it; run it in a terminal only to debug it.",
].join("\n");

export const APP_HOST_INPUT: CommandInput = {
  forms: [
    {
      words: [],
      effect: "read",
      terminalOnly: "speaks one JSON line per request on stdin and answers on stdout: a host process runs it, not a chat tool",
      summary: "Run log's app host: one JSON request per line in, one JSON answer per line out",
      positionals: [],
      flags: [],
    },
  ],
};

export const appHostCommand: Command = {
  usage: APP_HOST_USAGE,
  platform: "any",
  name: "appHost",
  terminalOnly: "runs log's app host as a long-lived stdio process for Hermes Desktop's plugin: a host process runs it, not a chat tool",
  effect: "read",
  input: APP_HOST_INPUT,
  summary: "Run log's app host for its MCP App views: one JSON request per line in, one JSON answer per line out",
  args: "",
  async run(_context, argv): Promise<CommandResult> {
    const parsed = parseArgs(argv, parserSpecOf(APP_HOST_INPUT));
    if (!parsed.ok) return refuseInput("appHost", parsed.error, APP_HOST_USAGE);
    if (parsed.positionals.length) return refuseInput("appHost", `unexpected argument "${parsed.positionals[0]}"`, APP_HOST_USAGE);
    const root = join(import.meta.dir, "..", "..", "..");
    return { code: await runAppHost({ root }).done };
  },
};
