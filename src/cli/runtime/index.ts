import { consoleErrorCode, isConsoleOperation, redactConsoleArgs, redactConsoleResult, runConsoleOperation, UNJOURNALED_TOOLS } from "../../console/operations/index.ts";
import type { ConsoleOperationDeps } from "../../console/operations/index.ts";
import { finishPairing, keepConnected, readBinding, startLink, startPairing, waitForLink } from "../../runtime/bridge/index.ts";
import type { Binding } from "../../runtime/bridge/index.ts";
import { hostname } from "node:os";
import type { Authority, ResultPayload, RunTool } from "../../runtime/bridge/index.ts";
import type { PlayScope } from "../../mcp/server/helpers/index.ts";
import { defaultDbPath, openDatabase, SCHEMA_VERSION } from "../../storage/schema/index.ts";
import { workspaceAccounts } from "../../platformKit/account/index.ts";
import { JSON_FLAG, openBrowser, parseArgs, parserSpecOf, refuse } from "../runner/helpers/index.ts";
import type { Command, CommandInput } from "../runner/types.ts";

export const LINK_ORIGIN = "https://log.listeningkit.com";

export const RUNTIME_USAGE = [
  "Usage: log runtime link [--origin <https://log.listeningkit.com>] [--noOpen] [--noConnect]   (the easy way: opens the console in your browser to approve this computer with one click, pairs it and keeps it connected)",
  "       log runtime init --origin <https://app.log.listeningkit.com> [--json]   (makes this workspace's private pairing proof and prints the challenge hash to paste into the console)",
  "       log runtime pair --token <pairing token> [--json]   (redeems the console's one-time pairing token and saves the runtime credential privately)",
  "       log runtime connect   (keeps the outbound bridge open: runs each signed request from the team's console or AI client here, journals it in log.db, reconnects on its own)",
  "       log runtime status [--json]   (which workspace this runtime is paired to, never the credential)",
].join("\n");

export const RUNTIME_INPUT: CommandInput = {
  forms: [
    { words: ["init"], effect: "write", summary: "Make this workspace's pairing proof and print the challenge hash for the console", positionals: [], flags: [{ name: "origin", kind: "string", description: "The hosted log origin, https" }, JSON_FLAG] },
    { words: ["pair"], effect: "write", summary: "Redeem the console's one-time pairing token and save the runtime credential privately", positionals: [], flags: [{ name: "token", kind: "string", description: "The one-time pairing token the console showed" }, JSON_FLAG] },
    { words: ["connect"], effect: "write", summary: "Keep the outbound bridge to the hosted service open and run each signed request here", positionals: [], flags: [] },
    { words: ["status"], summary: "Which workspace this runtime is paired to", positionals: [], flags: [JSON_FLAG] },
    { words: ["link"], effect: "write", summary: "Approve this computer in the console with one click, then pair it and keep it connected", positionals: [], flags: [{ name: "origin", kind: "string", description: "The hosted log origin, https (default https://log.listeningkit.com)" }, { name: "noOpen", kind: "boolean", description: "Print the approval link instead of opening the browser" }, { name: "noConnect", kind: "boolean", description: "Pair only; don't keep the bridge open afterwards" }] },
  ],
};

type ToolCaller = (name: string, input: Record<string, unknown>, scope?: PlayScope, caller?: "runtime" | "console") => Promise<{ isError?: boolean; structuredContent?: unknown; content?: unknown }>;

export const WATCHERS_EVERY_MS = 60_000;

export const runtimeDeps: { callTool: () => Promise<ToolCaller>; connect: typeof keepConnected; dbPath: () => string; startWatchers: (callTool: ToolCaller) => Promise<unknown>; startLink: typeof startLink; waitForLink: typeof waitForLink; openBrowser: (url: string) => boolean } = {
  callTool: async () => {
    const { runToolCall } = await import("../../mcp/server/index.ts");
    const { settleLocation } = await import("../../mcp/apps/index.ts");
    settleLocation("remote");
    void import("../../mcp/apps/browserView/helpers/index.ts").then(({ widgetHtml }) => widgetHtml()).catch(() => {});
    return (name, input, scope, caller = "runtime") => runToolCall(name, input, {}, undefined, undefined, undefined, undefined, scope, false, caller) as Promise<{ isError?: boolean; structuredContent?: unknown }>;
  },
  connect: keepConnected,
  dbPath: () => defaultDbPath(),
  startWatchers: (callTool) => callTool("watchersStart", {}),
  startLink,
  waitForLink,
  openBrowser,
};

export function accountsList(args: Record<string, unknown>): ResultPayload {
  return { state: "succeeded", result: workspaceAccounts(args) };
}

type ManifestTool = { name: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean }; outputSchema?: unknown; _meta?: Record<string, unknown> };

export function hostedRead(tool: ManifestTool): boolean {
  const hints = tool.annotations;
  return hints?.readOnlyHint === true && hints.destructiveHint === false && hints.idempotentHint === true;
}

export async function hostedManifest(names: Set<string>): Promise<ResultPayload> {
  const [{ statelessTools }, { appTools, REPORT_TOOL }] = await Promise.all([import("../../mcp/server/index.ts"), import("../../mcp/apps/index.ts")]);
  const { AROUND_READ_TOOL } = await import("../../mcp/apps/mapCards/types.ts");
  const app = new Set<string>([...appTools().map((tool) => tool.name), AROUND_READ_TOOL]);
  const tools = (statelessTools() as unknown as ManifestTool[])
    .filter((tool) => app.has(tool.name) || names.has(tool.name) || hostedRead(tool))
    .map(({ outputSchema, ...tool }) => (tool.name === REPORT_TOOL && outputSchema ? { ...tool, outputSchema } : tool));
  return { state: "succeeded", result: { tools, reads: tools.filter((tool) => !app.has(tool.name) && hostedRead(tool)).map((tool) => tool.name) } };
}

export async function toolManifest(args: Record<string, unknown>): Promise<ResultPayload> {
  const names = new Set(Array.isArray(args.names) ? args.names.map(String) : []);
  if (args.all === true) return hostedManifest(names);
  const [{ COMMANDS }, { GUIDE_TOOL, guideTool, toolsFromCommands }, { catalogTools }] = await Promise.all([import("../runner/index.ts"), import("../../mcp/server/helpers/index.ts"), import("../../mcp/catalog/index.ts")]);
  const tools = [...catalogTools(), ...toolsFromCommands(COMMANDS, { shell: false })]
    .filter((tool) => names.has(tool.name))
    .map((tool) => ({ name: tool.name, title: tool.title, description: tool.description, inputSchema: tool.inputSchema, annotations: tool.annotations }));
  const { appTools, reportTool } = await import("../../mcp/apps/index.ts");
  const { withCard } = await import("../../mcp/apps/cards.ts");
  const report = [...(names.has(GUIDE_TOOL) ? [guideTool()] : []), ...(names.has("report") ? [withCard(reportTool(), args.ui === true)] : [])];
  if (args.ui !== true && args.views !== true) return { state: "succeeded", result: { tools: [...tools, ...report] } };
  return { state: "succeeded", result: { tools: [...tools.map((tool) => withCard(tool as typeof tool & { _meta?: Record<string, unknown> }, args.ui === true)), ...report, ...appTools()] } };
}

export async function uiResources(tool: string, args: Record<string, unknown>): Promise<ResultPayload> {
  const { cardResources, readCard } = await import("../../mcp/apps/cards.ts");
  if (tool === "uiResourcesList") return { state: "succeeded", result: { resources: cardResources(true) } };
  const card = typeof args.uri === "string" ? await readCard(args.uri) : null;
  if (card) return { state: "succeeded", result: card };
  return { state: "failed", error: { code: "resourceNotFound", message: "no such ui resource" } };
}

export async function hostedPlayScope(authority?: Pick<Authority, "teamId" | "actorUserId" | "grantId"> | null): Promise<PlayScope> {
  const { hostedPlayOwner, playScope } = await import("../../mcp/server/helpers/index.ts");
  return playScope(hostedPlayOwner(authority));
}

export async function guideOperation(args: Record<string, unknown>, scope?: PlayScope): Promise<ResultPayload> {
  const { guideAnswer, playMeta } = await import("../../mcp/server/helpers/index.ts");
  const answer = guideAnswer(args, scope);
  if (answer.isError) return { state: "failed", error: { code: "guideUnknown", message: answer.text.slice(0, 2000) } };
  return { state: "succeeded", result: { text: answer.text, ...(answer.play === undefined ? {} : { play: playMeta(answer.play) }) } };
}

type ToolAnswer = { isError?: boolean; content?: unknown; structuredContent?: unknown; _meta?: unknown };

const textOf = ({ content }: ToolAnswer): string => (Array.isArray(content) ? content : []).map((part: { type?: string; text?: string }) => (part.type === "text" ? (part.text ?? "") : "")).filter(Boolean).join("\n");

export const MCP_ANSWER_FIELD = "mcpAnswer";

export function drawnPayload(answer: ToolAnswer): ResultPayload {
  const summary = (answer.structuredContent ?? {}) as Record<string, unknown>;
  const text = textOf(answer);
  if (answer.isError) return { state: "failed", result: summary, error: { code: typeof summary.error === "string" ? summary.error : (/^([a-zA-Z]{1,60}):/.exec(text)?.[1] ?? "toolFailed"), message: text.slice(0, 2000) } };
  return { state: "succeeded", result: { stdout: text, [MCP_ANSWER_FIELD]: { content: answer.content ?? [], structuredContent: summary, ...(answer._meta ? { _meta: answer._meta } : {}) } } };
}

function settledPayload(answer: ToolAnswer, content: Record<string, unknown>, result: Record<string, unknown>): ResultPayload {
  if (!answer.isError) return { state: "succeeded", result };
  const code = [content.code, content.error].find((c): c is string => typeof c === "string" && /^[a-zA-Z]{1,60}$/.test(c)) ?? "toolFailed";
  return { state: "failed", result, error: { code, message: String(content.stderr || content.message || textOf(answer) || "the tool failed").slice(0, 2000) } };
}

export async function reportOperation(args: Record<string, unknown>): Promise<ResultPayload> {
  const { REPORT_VIEW_META_KEY, runReport, runReportCards } = await import("../../mcp/apps/index.ts");
  const { ui, markdown, ...spec } = args;
  const answer = await runReportCards(spec, ui === true);
  if (answer.isError) return drawnPayload(answer);
  const text = textOf(answer);
  const view = answer._meta?.[REPORT_VIEW_META_KEY];
  const plain = markdown === true && ui === true ? await runReport(spec, false) : null;
  if (view && typeof view === "object") return { state: "succeeded", result: { text, spec: view, summary: answer.structuredContent ?? null, ...(plain && !plain.isError ? { markdown: textOf(plain) } : {}) } };
  return { state: "succeeded", result: { text, spec: answer.structuredContent ?? null } };
}

async function drawsCards(tool: string): Promise<boolean> {
  const [{ cardOfTool }, { AROUND_READ_TOOL, REPLIES_TOOL }, { BROWSER_VIEW_URI }] = await Promise.all([import("../../mcp/apps/cards.ts"), import("../../mcp/apps/mapCards/types.ts"), import("../../mcp/apps/index.ts")]);
  if (tool === AROUND_READ_TOOL) return false;
  const card = cardOfTool(tool);
  return tool === REPLIES_TOOL || Boolean(card && !card.uri.startsWith(BROWSER_VIEW_URI));
}

export function isolationRefusal(env: Record<string, string | undefined>): string | null {
  if (!env.LOG_RUNTIME_DIR || env.LOG_DB || env.LOG_INBOX_STATE) return null;
  return "a runtime paired under LOG_RUNTIME_DIR keeps its own log.db: set LOG_DB (or LOG_INBOX_STATE) to its own folder too, so it never journals into the default log.db";
}

export async function consoleOperation(tool: string, args: Record<string, unknown>, callTool: ToolCaller, deps: Omit<ConsoleOperationDeps, "callTool"> = {}): Promise<ResultPayload> {
  try {
    return { state: "succeeded", result: await runConsoleOperation(tool, args, { ...deps, callTool }) };
  } catch (error) {
    const code = consoleErrorCode(error);
    return { state: "failed", error: { code, message: code } };
  }
}

export async function hostedSignIn(args: Record<string, unknown>, authority: Pick<Authority, "actorUserId"> | null | undefined, call: (input: Record<string, unknown>) => Promise<unknown>, origin: string = readBinding()?.origin ?? ""): Promise<unknown> {
  const { deferredElicitation, signInCall, withPendingElicitation } = await import("../../mcp/apps/index.ts");
  const { ui, urlElicitation, elicitation, ...input } = args;
  const rung = ui === true ? "app" : urlElicitation === true ? "url" : "text";
  const deferred = deferredElicitation(typeof elicitation === "string" ? elicitation : null);
  const ran = await signInCall(input, (given) => call(given) as never, { rung, location: "remote", requester: authority?.actorUserId ?? "", origin, ...(rung === "url" ? { elicit: deferred.elicit } : {}) });
  return withPendingElicitation(ran, deferred.asked());
}

export function toolRunner(callTool: ToolCaller): RunTool {
  return async (tool, args, authority) => {
    if (tool === "accountsList") return accountsList(args);
    if (tool === "toolManifest") return toolManifest(args);
    if (tool === "uiResourcesList" || tool === "uiResourceRead") return uiResources(tool, args);
    if (tool === "report") return reportOperation(args);
    const scope = await hostedPlayScope(authority);
    if (tool === "getGuide") return guideOperation(args, scope);
    if (isConsoleOperation(tool)) return consoleOperation(tool, args, (name, input) => callTool(name, input, scope, "console"), { requester: authority?.actorUserId ?? "" });
    if (await drawsCards(tool)) return drawnPayload(await callTool(tool, args, scope));
    if (UNJOURNALED_TOOLS.includes(tool)) {
      const answer = await callTool(tool, args, scope);
      const content = (answer.structuredContent ?? {}) as Record<string, unknown>;
      return settledPayload(answer, content, content);
    }
    const { withCallFooter } = await import("../../mcp/server/index.ts");
    const ran = tool === "sessionsSignIn" ? await hostedSignIn(args, authority, (input) => callTool(tool, input, scope)) : await callTool(tool, args, scope);
    const answer = withCallFooter(tool, args, ran as Parameters<typeof withCallFooter>[2], scope);
    const content = (answer.structuredContent ?? {}) as Record<string, unknown>;
    const { browsers: _browsers, ...result } = content;
    return settledPayload(answer, content, result);
  };
}

const SUBS = ["init", "pair", "connect", "status", "link"] as const;

async function runConnect(context: Parameters<Command["run"]>[0], binding: Binding): Promise<{ code: number; stdout?: string; stderr?: string }> {
    const isolation = isolationRefusal(process.env);
    if (isolation) return { code: 1, stderr: `log runtime connect: ${isolation}` };
    const db = openDatabase(runtimeDeps.dbPath());
    const callTool = await runtimeDeps.callTool();
    const runTool = toolRunner(callTool);
    const onLine = (line: string) => context.err?.(line);
    const superviseWatchers = () => void runtimeDeps.startWatchers(callTool).catch((error: unknown) => onLine(`watchersStart: ${error instanceof Error ? error.message : String(error)}`));
    superviseWatchers();
    const watching = setInterval(superviseWatchers, WATCHERS_EVERY_MS);
    watching.unref?.();
    const closed = await runtimeDeps.connect({
      binding,
      db,
      runTool,
      isLive: (tool) => tool.endsWith("Live"),
      redact: redactConsoleArgs,
      redactResult: redactConsoleResult,
      unjournaled: (tool) => UNJOURNALED_TOOLS.includes(tool),
      hello: () => ({ runtimeVersion: "log", schemaVersion: SCHEMA_VERSION, capabilities: { persistentStorage: true, browserAvailable: Boolean(process.env.ADSPOWER_API_KEY || process.env.ADSPOWER_HOST), driver: process.env.ADSPOWER_API_KEY || process.env.ADSPOWER_HOST ? "adsPower" : "none", protocolVersion: 1, checkedAt: new Date().toISOString(), status: "passed" } }),
      onLine,
    }).finally(() => clearInterval(watching));
    db.close();
    return closed.code === 1000 ? { code: 0, stdout: "log runtime connect: stopped" } : { code: 1, stderr: `log runtime connect: closed ${closed.code} ${closed.reason}` };
}

export const runtimeCommand: Command = {
  usage: RUNTIME_USAGE,
  platform: "any",
  name: "runtime",
  terminalOnly: "pairs this workspace with hosted log and keeps its outbound bridge open as a long-lived service. Run `log runtime init --origin <url>`, `log runtime pair --token <t>` and `log runtime connect` in the workspace's terminal or its service manager.",
  effect: "write",
  input: RUNTIME_INPUT,
  summary: "Pair this workspace with hosted log and keep its outbound bridge open, so the team's console and AI clients run their requests here",
  args: "init --origin <url>|pair --token <t>|connect|status [--json]",
  async run(context, argv) {
    const sub = SUBS.find((s) => s === argv[0]);
    if (!sub) return { code: 1, stderr: `log runtime: say link, init, pair, connect or status\n${RUNTIME_USAGE}` };
    const form = RUNTIME_INPUT.forms[SUBS.indexOf(sub)];
    const parsed = parseArgs(argv.slice(1), parserSpecOf({ forms: [{ ...form, words: [] }] }));
    if (!parsed.ok) return { code: 1, stderr: `log runtime ${sub}: ${parsed.error}\n${RUNTIME_USAGE}` };
    const json = Boolean(parsed.flags["json"]);
    if (sub === "init") {
      const origin = String(parsed.flags["origin"] ?? "");
      if (!origin) return { code: 1, stderr: `log runtime init: --origin is needed\n${RUNTIME_USAGE}` };
      let started: { challengeHash: string; installationId: string };
      try {
        started = startPairing(origin);
      } catch (error) {
        return { code: 1, stderr: `log runtime init: ${error instanceof Error ? error.message : String(error)}` };
      }
      if (json) return { code: 0, stdout: JSON.stringify(started) };
      return { code: 0, stdout: `log runtime init: installation ${started.installationId}\n  challenge hash: ${started.challengeHash}\n  Paste it into the console's workspace pairing, then run: log runtime pair --token <the token it shows>` };
    }
    if (sub === "pair") {
      const token = String(parsed.flags["token"] ?? "");
      if (!token) return { code: 1, stderr: `log runtime pair: --token is needed\n${RUNTIME_USAGE}` };
      const paired = await finishPairing(token);
      if ("code" in paired) return { code: 1, stderr: `log runtime pair: ${paired.code}: ${paired.message}` };
      const view = { workspaceId: paired.workspaceId, installationId: paired.installationId, generation: paired.generation, expiresAt: paired.expiresAt, bridgeUrl: paired.bridgeUrl };
      return { code: 0, stdout: json ? JSON.stringify(view) : `log runtime pair: paired to workspace ${paired.workspaceId} (credential generation ${paired.generation}, saved privately, expires ${paired.expiresAt}). Next: log runtime connect` };
    }
    if (sub === "link") {
      const origin = String(parsed.flags["origin"] ?? LINK_ORIGIN);
      const say = (line: string) => context.err?.(line);
      let started;
      try {
        started = await runtimeDeps.startLink(origin, hostname());
      } catch (error) {
        return refuse("runtime link", "runtimeLinkRefused", error instanceof Error ? error.message : String(error));
      }
      if ("code" in started) return refuse("runtime link", "runtimeLinkRefused", `${started.code}: ${started.message}`);
      const opened = !parsed.flags["noOpen"] && runtimeDeps.openBrowser(started.verifyUrl);
      say(`\n  Link this computer to your log account\n\n  Code: ${started.userCode}\n  ${opened ? "Your browser opened. Check the code matches, then press Approve." : `Open ${started.verifyUrl} and press Approve.`}\n\n  Waiting for approval...`);
      const approved = await runtimeDeps.waitForLink(origin, started);
      if ("code" in approved) return refuse("runtime link", approved.code === "linkExpired" ? "runtimeLinkExpired" : "runtimeLinkRefused", `${approved.code}: ${approved.message}`);
      const paired = await finishPairing(approved.pairingToken);
      if ("code" in paired) return refuse("runtime link", "runtimeLinkRefused", `${paired.code}: ${paired.message}`);
      say(`  Linked. This computer is now workspace ${paired.workspaceId}.`);
      if (parsed.flags["noConnect"]) return { code: 0, stdout: "log runtime link: linked. Start it any time with log runtime connect" };
      say("  Connected. Keep this window open while you use log from the console or your AI.\n");
      return runConnect(context, paired);
    }
    const binding = readBinding();
    if (sub === "status") {
      const view = binding ? { paired: true, origin: binding.origin, workspaceId: binding.workspaceId, installationId: binding.installationId, generation: binding.generation, expiresAt: binding.expiresAt } : { paired: false };
      return { code: 0, stdout: json ? JSON.stringify(view) : binding ? `log runtime status: paired to workspace ${binding.workspaceId} at ${binding.origin} (generation ${binding.generation}, expires ${binding.expiresAt})` : "log runtime status: not paired (log runtime init, then log runtime pair)" };
    }
    if (!binding) return { code: 1, stderr: "log runtime connect: not paired yet (log runtime link)" };
    return runConnect(context, binding);
  },
};
