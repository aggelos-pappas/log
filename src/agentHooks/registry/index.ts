import { serviceHookCommand } from "../../contextLayer/service/client.ts";
import { CONTEXT_PORT } from "../../contextLayer/service/types.ts";
import { HARNESS_TABLE_START, withHarnessTable } from "../harness/client.ts";
import { HAND_ROLLED_MATCHER } from "../handRolled/types.ts";
import type { AgentHook, HookEvent, HookFile } from "./types.ts";

export const HARNESS_README = "docs/harnesses/README.md";

export type { AgentHook, HookEvent, HookFile, HookHost } from "./types.ts";

export const MCP_SERVER_NAME = "log";

export const TOOL_MATCHER = `Bash|PowerShell|Monitor|mcp__${MCP_SERVER_NAME}__.*`;

export const SHELL_MATCHER = "Bash|PowerShell|Monitor";

const PAGE_STATE = "scripts/hooks/pageState.ts";
const LIVE_LOGS = "scripts/hooks/liveLogs.ts";
const STORAGE = "scripts/hooks/storage.ts";
const ENGINES = "scripts/hooks/engines.ts";
const INBOX = "scripts/hooks/inbox.ts";
const MEMORY = "scripts/hooks/knowledge.ts";
const QUEUE = "scripts/hooks/queue.ts";
const X_LIVE = "scripts/hooks/xLive.ts";
const CHAT_NAMES = "scripts/hooks/chatNames.ts";
const USE_CASES = "scripts/hooks/useCases.ts";
const RELATE = "scripts/hooks/relate.ts";
const HAND_ROLLED = "scripts/hooks/handRolled.ts";
export const EVENT_SCRIPT = "scripts/hooks/event.ts";

export const AGENT_HOOKS: readonly AgentHook[] = [
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: PAGE_STATE, timeout: 20, why: "where every open browser is, the moment a session starts or comes back from compaction" },
  { event: "UserPromptSubmit", script: PAGE_STATE, timeout: 20, why: "where every open browser is, with each of the owner's prompts" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: STORAGE, timeout: 30, why: "~/.logCli/runs over 2 GB or the disk nearly full: said with `log runs prune` before AdsPower refuses to start" },
  { event: "UserPromptSubmit", script: STORAGE, timeout: 30, why: "the same storage check with each of the owner's prompts (measured at most every 15 minutes), and once per session a newer log release to ask the owner about (docs/updates.md)" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: ENGINES, timeout: 10, why: "which commands run on the direct-API engine (from DIRECT_ROUTES) and each account's session state and governor use, so a session coming back from compaction knows the engines; and, loudly, when the log MCP server runs older code than the checkout, and which code files have uncommitted local changes (rule 163)" },
  { event: "UserPromptSubmit", script: ENGINES, timeout: 10, why: "the same engine line with the owner's prompt, only when an account's session state, its governor use or the MCP server's freshness changed" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: MEMORY, timeout: 10, why: "log's memory is there and how to search it and save to it, with how many chunks log.db holds, so a session looks things up before it guesses" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: INBOX, timeout: 15, why: "anyone who wrote to a signed-in account's inbox since the last look (every platform's inbox, incl. X Chat, read in the background every 4 to 8 minutes, and what each account's live watcher pushed: X Chat's socket, Discord's gateway, Slack's websocket in every workspace, rule 123), said loudly so a reply is never missed; and, from each X account's local inbox store with no network, who wrote last and is waiting on a reply" },
  { event: "UserPromptSubmit", script: INBOX, timeout: 15, why: "the same inbox check with each of the owner's prompts: a poll starts when one is due, and new messages from the last poll are put in front of the agent" },
  { event: "PostToolUse", matcher: TOOL_MATCHER, script: INBOX, timeout: 15, why: "the same inbox check after a log tool or shell call, so a reply that lands mid-task is said at once" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: QUEUE, timeout: 10, why: "what every account's queue did since the last look (held, sent, cooling off, stopped), so a queue is never running out of the agent's sight (rule 109)" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: USE_CASES, timeout: 10, why: "the play this session loaded, read from its own transcript, put back with the step it reached when the session comes back from compaction or resumes, and the context layer service started (rule 158)" },
  { event: "UserPromptSubmit", script: USE_CASES, service: "/hook", timeout: 10, why: "the play the owner's prompt asks for, matched against every use case's own \"How the owner asks for it\" phrases and title, named with getGuide to load it before anything is done (rule 158)" },
  { event: "UserPromptSubmit", script: RELATE, timeout: 10, why: "the people the owner's prompt names (@handle or a known handle), looked up in the Relate graph projected from log.db: which accounts talk with them, what they engaged, the groups they share, who could introduce them and who is in the same orbit; silent when nobody is named, and the graph rebuilt in the background when log.db has moved on" },
  { event: "UserPromptSubmit", script: QUEUE, timeout: 10, why: "the same queue events with each of the owner's prompts" },
  { event: "PostToolUse", matcher: TOOL_MATCHER, script: QUEUE, timeout: 10, why: "the same queue events after a log tool or shell call, so a held item or a cool-off is acted on at once" },
  { event: "SessionStart", matcher: "startup|resume|clear|compact", script: X_LIVE, timeout: 10, why: "what X's own client shows on each X account right now (its unread notifications, DMs and X Chat, read through the account's one session the way x.com polls it), and every new like, retweet, reply, quote, mention or follow since this Claude session last looked (rule 109)" },
  { event: "UserPromptSubmit", script: X_LIVE, timeout: 10, why: "the same X live state with each of the owner's prompts, only what is new for this session" },
  { event: "PostToolUse", matcher: TOOL_MATCHER, script: X_LIVE, timeout: 10, why: "the same X live state after a log tool or shell call, so a reply on a post is answered mid-task" },
  { event: "PreToolUse", matcher: `mcp__${MCP_SERVER_NAME}__(discord|slack|instagram).*`, script: CHAT_NAMES, timeout: 10, why: "a Discord, Slack or Instagram call that names its chat by a bare id is refused and told to pass the name (a person, a group, or \"<server> #<channel>\"), so the owner sees where every call goes (rule 154)" },
  { event: "PreToolUse", matcher: SHELL_MATCHER, script: LIVE_LOGS, timeout: 10, why: "a log-cli run that would hide its lines (piped through tail or head) is refused before it starts; a long one off a Monitor is told to start one (rule 26); any log action run by hand from a shell is refused and pointed at its MCP tool (rule 163)" },
  { event: "PreToolUse", matcher: HAND_ROLLED_MATCHER, script: HAND_ROLLED, timeout: 10, why: "a hand-rolled data read or action (a scratch script or raw query against log.db, a curl to a platform or a link, a one-off python or bun -e), unwrapped from heredocs, written files and execute_code, is labelled readsData or actsOnData with its target, counted in log.db, and advised, never blocked, to become a log tool through getGuide({ useCase: \"log/toolFromOneOff\" }) (rule 163)" },
  { event: "PostToolUse", matcher: TOOL_MATCHER, script: PAGE_STATE, timeout: 20, why: "a browser landed on a known state (checkpoint, captcha, prompt) or a step failed: its resolver, at once" },
  { event: "Stop", script: INBOX, timeout: 15, why: "in Claude Code, the turn does not end while this session's push watch is down: it is told to re-arm the push Monitor, at most every five minutes and never twice in one stop (issue 528)" },
  { event: "Stop", script: PAGE_STATE, timeout: 20, why: "the turn does not end while a browser sits on a state log-cli can resolve (rule 35)" },
];

export type CommandHost = "claudeCode" | "codex";

export function hookCommand(host: CommandHost, script: string, service?: string): string {
  const bun = host === "claudeCode" ? `bun "$CLAUDE_PROJECT_DIR/${script}"` : `bun "$(git rev-parse --show-toplevel)/${script}" --host ${host}`;
  return service ? serviceHookCommand(host === "claudeCode" ? service : `${service}?host=${host}`, bun) : bun;
}

export const HOOK_SERVICE_URL = `http://127.0.0.1:${CONTEXT_PORT}/hooks`;

const SERVED_EVENTS: readonly HookEvent[] = ["UserPromptSubmit", "PostToolUse", "Stop"];

const REFUSING: readonly string[] = [CHAT_NAMES, LIVE_LOGS, HAND_ROLLED];

function execHook(script: string, timeout: number, extra: string[] = []): Record<string, unknown> {
  return { type: "command", command: "bun", args: [`\${CLAUDE_PROJECT_DIR}/${script}`, ...extra], timeout };
}

export function joinedMatcher(hooks: readonly AgentHook[]): string | undefined {
  if (hooks.some((h) => !h.matcher)) return undefined;
  return [...new Set(hooks.flatMap((h) => (h.matcher as string).split("|")))].join("|");
}

export function claudeCodeHooks(hooks: readonly AgentHook[]): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  const byEvent = new Map<HookEvent, AgentHook[]>();
  for (const hook of hooks) byEvent.set(hook.event, [...(byEvent.get(hook.event) ?? []), hook]);
  for (const [event, list] of byEvent) {
    const refusing = list.filter((h) => REFUSING.includes(h.script));
    const rest = list.filter((h) => !REFUSING.includes(h.script));
    for (const hook of refusing) (out[event] ??= []).push({ ...(hook.matcher ? { matcher: hook.matcher } : {}), hooks: [execHook(hook.script, hook.timeout)] });
    if (!rest.length) continue;
    const matcher = joinedMatcher(rest);
    const timeout = Math.max(...rest.map((h) => h.timeout));
    const handler = SERVED_EVENTS.includes(event) ? { type: "http", url: `${HOOK_SERVICE_URL}/${event}`, timeout } : execHook(EVENT_SCRIPT, timeout, [event]);
    (out[event] ??= []).push({ ...(matcher ? { matcher } : {}), hooks: [handler] });
  }
  return out;
}

export function hooksFor(host: CommandHost, hooks: readonly AgentHook[] = AGENT_HOOKS): Record<string, unknown[]> {
  if (host === "claudeCode") return claudeCodeHooks(hooks);
  const out: Record<string, unknown[]> = {};
  for (const hook of hooks) {
    const group = { ...(hook.matcher ? { matcher: hook.matcher } : {}), hooks: [{ type: "command", command: hookCommand(host, hook.script, hook.service), timeout: hook.timeout }] };
    (out[hook.event] ??= []).push(group);
  }
  return out;
}

const CURSOR_EVENTS: Readonly<Partial<Record<HookEvent, string>>> = { SessionStart: "sessionStart", PostToolUse: "postToolUse" };

export function cursorHooks(hooks: readonly AgentHook[] = AGENT_HOOKS): Record<string, unknown> {
  const out: Record<string, unknown[]> = {};
  for (const [event, name] of Object.entries(CURSOR_EVENTS) as [HookEvent, string][]) {
    const answering = hooks.filter((h) => h.event === event && !REFUSING.includes(h.script));
    if (answering.length) out[name] = [{ command: `bun ${EVENT_SCRIPT} ${event} --host cursor` }];
  }
  return { version: 1, hooks: out };
}

export const ANTIGRAVITY_SCRIPT = "scripts/hooks/antigravity.ts";

const ANTIGRAVITY_EVENTS: readonly [HookEvent, string][] = [
  ["SessionStart", "SessionStart"],
  ["UserPromptSubmit", "PreInvocation"],
  ["PreToolUse", "PreToolUse"],
  ["PostToolUse", "PostToolUse"],
  ["Stop", "Stop"],
];

const ANTIGRAVITY_TOOLS = `run_command|call_mcp_tool|mcp_${MCP_SERVER_NAME}_.*|mcp_${MCP_SERVER_NAME}_${MCP_SERVER_NAME}_.*`;

export function antigravityHooks(hooks: readonly AgentHook[] = AGENT_HOOKS): Record<string, unknown> {
  const out: Record<string, unknown[]> = {};
  for (const [event, name] of ANTIGRAVITY_EVENTS) {
    if (!hooks.some((h) => h.event === event)) continue;
    const handler = { type: "command", command: `bun ../${ANTIGRAVITY_SCRIPT} ${name}`, timeout: 30 };
    const tool = event === "PreToolUse" || event === "PostToolUse";
    out[name] = [tool ? { matcher: ANTIGRAVITY_TOOLS, hooks: [handler] } : handler];
  }
  return { "log-hooks": out };
}

export const HERMES_PLUGIN_NAME = "log";

export const HERMES_PLUGIN_DIR = "hermesPlugin";

export const HERMES_GENUI_TOOLS = ["assistant_calendar", "assistant_ideas", "assistant_inbox", "assistant_items", "assistant_open", "assistant_report", "assistant_setup", "board_page", "dashboard", "find_photos", "market_history", "save_recipe", "show_blocks"] as const;

export function hermesPluginYaml(version: string): string {
  return [
    `name: ${HERMES_PLUGIN_NAME}`,
    `version: ${version} # x-release-please-version`,
    `description: "log by ListeningKit for Hermes, as one plugin: every play as a log:<play> skill, log's GenUI blocks and report views (tools, recipes, the dashboard tab and the Desktop half), and the hooks. Before each model call, pre_llm_call puts the play the prompt asks for, names it resolves, pending inbox messages and browser states in front of the model; pre_tool_call refuses a script that parses log output and names the flag that narrows it; transform_tool_result adds the messages that landed while a log tool ran and advises turning a hand-rolled read into a log tool; post_llm_call times the turn; a message the account watchers hear between turns starts a turn in that chat through ctx.inject_message (needs plugins.entries.log.allow_gateway_injection: true); on chats that can't draw, transform_llm_output swaps a view's tag for its text. log's tools come from the log MCP server in config.yaml (hermes mcp add log --command logMcp), which a native plugin can't declare; the hook says so when it's missing. Written from src/agentHooks/registry (bun run check:agentHooks --write)."`,
    "provides_tools:",
    ...HERMES_GENUI_TOOLS.map((tool) => `  - ${tool}`),
    "provides_hooks:",
    "  - pre_llm_call",
    "  - pre_tool_call",
    "  - transform_tool_result",
    "  - post_llm_call",
    "  - transform_llm_output",
    "",
  ].join("\n");
}

function parsedOrNull(text: string | null): Record<string, unknown> | null {
  if (text === null) return null;
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const jsonText = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

function hooksKeyFile(path: string, wanted: Record<string, unknown[]>, header: Record<string, unknown> = {}): HookFile {
  return {
    path,
    format: "json",
    same: (current) => JSON.stringify(parsedOrNull(current)?.hooks ?? null) === JSON.stringify(wanted),
    wanted: (current) => jsonText({ ...header, ...(parsedOrNull(current) ?? {}), hooks: wanted }),
  };
}

function wholeFile(path: string, wanted: Record<string, unknown>): HookFile {
  return { path, format: "json", same: (current) => JSON.stringify(parsedOrNull(current)) === JSON.stringify(wanted), wanted: () => jsonText(wanted) };
}

export function hookFiles(hooks: readonly AgentHook[] = AGENT_HOOKS, hermesVersion = "0.2.1"): HookFile[] {
  const yaml = hermesPluginYaml(hermesVersion);
  return [
    hooksKeyFile(".claude/settings.json", hooksFor("claudeCode", hooks)),
    hooksKeyFile(".codex/hooks.json", hooksFor("codex", hooks), { description: "log-cli's agent hooks, written from src/agentHooks/registry (bun run check:agentHooks --write)." }),
    wholeFile(".cursor/hooks.json", cursorHooks(hooks)),
    wholeFile(".agents/hooks.json", antigravityHooks(hooks)),
    { path: `${HERMES_PLUGIN_DIR}/plugin.yaml`, format: "text", same: (current) => (current ?? "").replace(/\r\n/g, "\n") === yaml, wanted: () => yaml },
    {
      path: HARNESS_README,
      format: "text",
      same: (current) => current !== null && current.includes(HARNESS_TABLE_START) && withHarnessTable(current.replace(/\r\n/g, "\n")) === current.replace(/\r\n/g, "\n"),
      wanted: (current) => withHarnessTable((current ?? "").replace(/\r\n/g, "\n")),
    },
  ];
}

export function toolIsHooked(tool: string, hooks: readonly AgentHook[] = AGENT_HOOKS): boolean {
  return hooks.some((h) => h.event === "PostToolUse" && h.matcher !== undefined && new RegExp(`^(?:${h.matcher})$`).test(`mcp__${MCP_SERVER_NAME}__${tool}`));
}
