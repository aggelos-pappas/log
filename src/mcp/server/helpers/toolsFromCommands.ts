import { formToolName, inputSchemaOf } from "../../../cli/runner/helpers/commandInput.ts";
import { commandKey, isPlatform, platformLabel, toolBaseName } from "../../../cli/runner/helpers/platforms.ts";
import type { Command, InputForm, ToolEffect } from "../../../cli/runner/types.ts";
import type { LogTool } from "../types.ts";
import { TOOL_RESULT_SCHEMA } from "../types.ts";
import { isLongRunning } from "../../../platformKit/gates/helpers/commandGates.ts";
import { cite, rulesLine } from "./agentRules.ts";
import { guideLine, guideOfCommand } from "./guides.ts";
import { annotationsOf, LIVE_SUFFIX, titleOf } from "./toolAnnotations.ts";
import { ARGS_TOOLS_GIVEN_FORMS } from "./toolAliases.ts";

export const commandWords = (command: Command): string =>
  isPlatform(command.platform) ? `${command.platform} ${command.name}` : command.platform === "byArgument" ? `<platform> ${command.name}` : command.name;

export interface CommandTool {
  tool: string;
  command: Command;
  form: InputForm | null;
  live: boolean;
  forced: string[];
  effect: ToolEffect;
}

export const OWNER_EFFECTS: ReadonlySet<ToolEffect> = new Set(["write", "delete"]);

export const LOCAL_LIVE_FLAGS: ReadonlySet<string> = new Set(["apply", "write"]);

export function isLocalLiveTwin(entry: { live: boolean; forced?: readonly string[] }): boolean {
  return entry.live && (entry.forced ?? []).some((flag) => LOCAL_LIVE_FLAGS.has(flag));
}

export function actsAsOwner(entry: Pick<CommandTool, "live" | "effect" | "command"> & { forced?: readonly string[] }): boolean {
  return entry.live && OWNER_EFFECTS.has(entry.effect) && isPlatform(entry.command.platform) && !isLocalLiveTwin(entry);
}

export const PLAY_HANDLE = { type: "string", description: "The play handle getGuide returned, when this caller keeps more than one play; left out, the caller's own play is used. The play decides which step this call is, and a send a play names goes out only under a play that names it" };

export const ARGS_LIVE_FLAGS = ["live", "likes"] as const;

export function argsLiveFlags(command: Command): string[] {
  if (command.input) return [...new Set(command.input.forms.flatMap((form) => form.flags.filter((f) => f.live).map((f) => f.name)))];
  return ARGS_LIVE_FLAGS.filter((flag) => new RegExp(`--${flag}\\b`).test(command.usage));
}

function formTools(command: Command, form: InputForm): CommandTool[] {
  const tool = formToolName(command, form);
  const effect = form.effect ?? command.effect;
  const liveFlags = form.flags.filter((f) => f.live);
  const plain: InputForm = { ...form, flags: form.flags.filter((f) => !f.live) };
  const tools: CommandTool[] = [{ tool, command, form: plain, live: false, forced: [], effect }];
  const liveEffect = form.liveEffect ?? effect;
  if (liveFlags.length === 1) tools.push({ tool: `${tool}${LIVE_SUFFIX}`, command, form: plain, live: true, forced: [liveFlags[0].name], effect: liveEffect });
  if (liveFlags.length > 1) tools.push({ tool: `${tool}${LIVE_SUFFIX}`, command, form, live: true, forced: [], effect: liveEffect });
  return tools;
}

export function commandTools(commands: readonly Command[]): CommandTool[] {
  return commands
    .filter((command) => !command.terminalOnly)
    .flatMap((command): CommandTool[] => {
      if (command.input) return command.input.forms.filter((form) => !form.terminalOnly).flatMap((form) => formTools(command, form));
      const plain: CommandTool = { tool: toolBaseName(command), command, form: null, live: false, forced: [], effect: command.effect };
      return argsLiveFlags(command).length ? [plain, { ...plain, tool: `${toolBaseName(command)}${LIVE_SUFFIX}`, live: true }] : [plain];
    });
}

export function identityOf(entry: Pick<CommandTool, "command" | "form">, argv: readonly string[]): { platform: string | null; capability: string } {
  const { command } = entry;
  const platform = isPlatform(command.platform) ? command.platform : command.platform === "byArgument" && isPlatform(argv[0]) ? argv[0] : null;
  return { platform, capability: [command.name, ...(entry.form?.words ?? [])].join(".") };
}

export function legacyArgsTool(name: string, commands: readonly Command[]): CommandTool | null {
  if (!ARGS_TOOLS_GIVEN_FORMS.has(name)) return null;
  for (const command of commands) {
    if (!command.input || command.terminalOnly) continue;
    const base = toolBaseName(command);
    const live = name === `${base}${LIVE_SUFFIX}`;
    if (name !== base && !live) continue;
    return { tool: name, command, form: null, live, forced: [], effect: command.effect };
  }
  return null;
}

export interface ToolOptions {
  full?: boolean;
  shell?: boolean;
}

export const SHELL_CLIENTS = /claude-code|codex/i;

export function hasShell(clientName: string | undefined): boolean {
  return clientName === undefined || SHELL_CLIENTS.test(clientName);
}

export function longRunLine(options: ToolOptions, minutes = "seconds to minutes"): string {
  return options.shell === false
    ? `Runs for ${minutes}: every line it streams comes back in the result's \`progress\` (with its time), and the result says where every open browser is (\`browsers\`, \`next\`, \`needsOwner\`) (${cite(26, 54)}). A run that outlasts the call's wait (\`waitMs\`, default 20 s, at most 50 s) comes back as a job (\`exit\` -1, \`job.id\`): follow it with \`jobStatus\` { jobId, afterLine }, stop it at its next browser step with \`jobCancel\`.`
    : `Runs for ${minutes}: start a Monitor on \`tail -f ~/.logCli/mcp/<day>.log\` before calling, so the owner watches it live (${cite(26)}). A run that outlasts the call's wait (\`waitMs\`, default 20 s, at most 50 s) comes back as a job (\`exit\` -1, \`job.id\`): follow it with \`jobStatus\` { jobId, afterLine }, stop it at its next browser step with \`jobCancel\`.`;
}

export const WAIT_MS = { type: "integer", description: "How long this call waits for the run, in ms (default 20000, at most 50000). A run still going then comes back as a job: follow it with jobStatus" };

const CONFIRM_LIVE = (place: string) => ({ type: "boolean", description: `Set true only when the owner asked for this live run (it acts on ${place})` });
const CONFIRM_BYPASS = { type: "boolean", description: "Set true only when the owner asked for a run outside the account's local waking hours (rule 20)" };

function formUsage(command: Command, form: InputForm): string[] {
  const lines = command.usage.split("\n").map((line) => line.replace(/^\s*Usage:\s*/, "").trim()).filter(Boolean);
  const head = `${commandWords(command)}${form.words.length ? ` ${form.words.join(" ")}` : ""}`;
  const otherWords = new Set((command.input?.forms ?? []).flatMap((f) => (f === form ? [] : f.words.length > form.words.length && form.words.every((w, i) => f.words[i] === w) ? [f.words[form.words.length]] : f.words.slice(0, 1))));
  const own = lines.filter((line) => (line === `log ${head}` || line.startsWith(`log ${head} `)) && !otherWords.has(line.slice(`log ${head} `.length).split(" ")[0]));
  const notes = lines.filter((line) => !line.startsWith("log "));
  return [...(own.length ? own : lines.filter((line) => line.startsWith("log "))), ...notes];
}

export const NOTES: Readonly<Record<string, string[]>> = {
  researchAppReviews: ['For a named app, follow getGuide({ useCase: "research/citedBrief" }) and verify the store IDs against the app publisher. Pass returned evidence references to researchAnalyzeEvidence with TikTok and Reddit references.'],
  researchMarketPlan: ['Read getGuide({ useCase: "research/marketDiscovery" }) for source collection, validation and inventory export.'],
  researchMarketRun: ["Set both social targets to zero for a public-only run. Use the live form with explicit confirmation and saved accounts for social collection."],
  researchMarketSearch: ["Run one bounded query for the selected storefront. Keep the search reference and follow the reported stop status."],
  researchAnalyzeEvidence: ['Start collection with getGuide({ useCase: "research/citedBrief" }). The result ranks stories and carries citations and coverage for the host synthesis.'],
  facebookConnect: [`Runs --noPrompt: saved cookies that work end it at once; otherwise it signs in by itself from the account's saved email, password and 2FA secret (the local accounts file) (${cite(21)}), and anything it can't handle waits for the owner in the visible window (up to --wait seconds, default 600). Progress streams to the live log.`],
  inspectStart: ["Opens the account's browser as its own process (detach: true) and returns once the gate and self-check passed. It stays open until `inspectDo` with action stop (or 30 idle minutes)."],
  inspectDo: ["Sends one step to the open session and returns its snapshot (element refs), requests and rea reading. Steps that act on the platform (click, type, press, solve, signIn, code, pin…) are `inspectDoLive`."],
  inspectDoLive: ["Sends one step that acts on the platform to the open session and returns its snapshot (element refs), requests and rea reading."],
  facebookJoinGroup: [
    "Needs the account's browser open first: inspectStart { account, detach: true }. Then, in order:",
    "1. join group --account <a> --group <url|id> : reads the group page (Facebook's viewer_join_state from the page itself), clicks nothing. Run again later to check pending → accepted.",
    "2. facebookJoinGroupLive: join group … --live (confirmLive) : presses Join; the questions, rules and join path go to the group's record (agencyGroups.joinSubmission.options).",
    "3. join group … --answer --set 1=<option label or text> --set 2=… --agree : the answers (the Clack stepper needs a terminal; --set is the same over MCP). Saved to the group's record, not sent.",
    "4. join group … --fill (dry run), then facebookJoinGroupLive: --fill --live --submit (confirmLive) : the answers into the group's dialog, Submit confirmed by Facebook (QUESTIONNAIRE_COMPLETED). --show reads the record at any time.",
  ],
  facebookProfileSetup: [`Without --live it only reads the profile and lists its controls in the run's profileFound.txt. facebookProfileSetupLive with --live uploads socialAccounts.profilePhoto and coverPhoto in one run (${cite(28)}): only when the owner asked.`],
};

function guideLines(command: Command): string[] {
  const topic = guideOfCommand(command);
  return topic ? [guideLine(topic)] : [];
}

function usageHeads(usage: string): string[] {
  return usage.split("\n").map((line) => line.replace(/^\s*Usage:\s*/, "").trim()).filter((line) => line.startsWith("log "));
}

const SPEND_LINE = "Live spends money (a priced lookup) but changes nothing on any account, so it is read-only and can run alongside other calls. Call it only when the owner asked for that spend, with approvedBy and confirmLive: true (rule 41).";
const LIVE_LINE = (place: string) => `Live on ${place}: it acts there (posts, clicks, joins or changes something). Call it only when the owner asked for this live run, with confirmLive: true (${cite(8, 10)}).`;
const LOCAL_LINE = (what: string) => `Live: ${what.replace(/\.$/, "")}. No account on a platform is contacted. Call it only when the owner asked for this run, with confirmLive: true (${cite(8)}).`;
function liveLine(entry: CommandTool, form: InputForm): string {
  const local = form.flags.find((f) => f.live && LOCAL_LIVE_FLAGS.has(f.name)) ?? entry.command.input?.forms.flatMap((f) => f.flags).find((f) => f.live && entry.forced.includes(f.name) && LOCAL_LIVE_FLAGS.has(f.name));
  return local ? LOCAL_LINE(local.description) : LIVE_LINE(platformLabel(entry.command));
}

function typedTool(entry: CommandTool, form: InputForm, options: ToolOptions): LogTool {
  const { command } = entry;
  const { properties, required } = inputSchemaOf(form, { live: entry.live });
  const bypass = form.flags.some((f) => f.bypass);
  const title = titleOf(form.summary, entry.live, platformLabel(command));
  return {
    name: entry.tool,
    title,
    description: [
      `${form.summary}.`,
      ...(entry.live ? [entry.effect === "spend" ? SPEND_LINE : liveLine(entry, form)] : []),
      command.summary,
      ...(options.full ? formUsage(command, form) : formUsage(command, form).filter((line) => line.startsWith("log "))),
      ...(NOTES[entry.tool] ?? []),
      `Fill the named fields; each value goes through whole.${bypass ? " `bypass` (outside the account's hours) needs confirmBypass: true, only when the owner asked." : ""}${!entry.live && entry.command.input?.forms.some((f) => f.words.join() === form.words.join() && f.flags.some((flag) => flag.live)) ? ` What acts on ${platformLabel(command)} is \`${entry.tool}${LIVE_SUFFIX}\`.` : ""}`,
      ...(isLongRunning(command) ? [longRunLine(options)] : []),
      ...guideLines(command),
      rulesLine(commandKey(command)),
    ].join("\n"),
    annotations: annotationsOf(entry.effect, entry.live, title),
    inputSchema: {
      type: "object",
      properties: { ...properties, ...(entry.live ? { confirmLive: CONFIRM_LIVE(platformLabel(command)) } : {}), ...(bypass ? { confirmBypass: CONFIRM_BYPASS } : {}), ...(isLongRunning(command) ? { waitMs: WAIT_MS } : {}), ...(actsAsOwner(entry) ? { playHandle: PLAY_HANDLE } : {}) },
      ...(required.length || entry.live ? { required: [...required, ...(entry.live ? ["confirmLive"] : [])] } : {}),
      additionalProperties: false,
    },
    outputSchema: TOOL_RESULT_SCHEMA,
  };
}

function argsTool(entry: CommandTool, options: ToolOptions): LogTool {
  const { command } = entry;
  const liveFlags = argsLiveFlags(command).map((f) => `--${f}`).join(" or ");
  const title = titleOf(command.summary, entry.live, platformLabel(command));
  return {
    name: entry.tool,
    title,
    description: [
      `log ${commandWords(command)}${command.args ? ` ${command.args}` : ""}`,
      ...(entry.live ? [entry.effect === "spend" ? SPEND_LINE : LIVE_LINE(platformLabel(command))] : []),
      command.summary,
      ...(options.full ? [command.usage] : usageHeads(command.usage)),
      ...(NOTES[command.name] ?? []),
      entry.live
        ? `Pass the arguments after the command name in \`args\`, with ${liveFlags}. \`--bypass\` (outside the account's hours) needs confirmBypass: true, only when the owner asked.`
        : `Pass the arguments after the command name in \`args\`, e.g. ["--json"].${liveFlags ? ` It never takes ${liveFlags}: that is \`${entry.tool}${LIVE_SUFFIX}\`.` : ""} \`--bypass\` (outside the account's hours) needs confirmBypass: true, only when the owner asked.`,
      ...(isLongRunning(command) ? [longRunLine(options)] : []),
      ...guideLines(command),
      rulesLine(commandKey(command)),
    ].join("\n"),
    annotations: annotationsOf(entry.effect, entry.live, title),
    inputSchema: {
      type: "object",
      properties: {
        args: { type: "array", items: { type: "string" }, description: command.platform === "byArgument" ? `Arguments for \`log <platform> ${command.name}\`, the platform first (e.g. ["facebook", "reel"])` : `Arguments for \`log ${commandWords(command)}\`` },
        ...(entry.live ? { confirmLive: CONFIRM_LIVE(platformLabel(command)) } : {}),
        confirmBypass: CONFIRM_BYPASS,
        ...(isLongRunning(command) ? { waitMs: WAIT_MS } : {}),
        ...(actsAsOwner(entry) ? { playHandle: PLAY_HANDLE } : {}),
      },
      ...(entry.live ? { required: ["args", "confirmLive"] } : {}),
      additionalProperties: false,
    },
    outputSchema: TOOL_RESULT_SCHEMA,
  };
}

export function toolsFromCommands(commands: readonly Command[], options: ToolOptions = {}): LogTool[] {
  return commandTools(commands).map((entry) => (entry.form ? typedTool(entry, entry.form, options) : argsTool(entry, options)));
}
