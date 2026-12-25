import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, watch } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ElicitResultSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ListToolsResult } from "@modelcontextprotocol/sdk/types.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { COMMANDS, defaultSendInspect, runCli } from "../../cli/runner/index.ts";
import type { CommandContext } from "../../cli/runner/types.ts";
import { setLogSink } from "../../observability/processLog/index.ts";
import type { LogLine } from "../../observability/processLog/index.ts";
import type { ActiveCall } from "../../observability/timing/index.ts";
import { FLOWS_DIR, listFlows, loadFlow } from "../../browser/flow/index.ts";
import { browserViews } from "../../browser/inspect/index.ts";
import type { BrowserView } from "../../browser/inspect/index.ts";
import type { FlowDefinition } from "../../browser/flow/index.ts";
import { appendLiveLine, liveLogDir } from "../../observability/liveLog/index.ts";
import { msText, timeCall } from "../../observability/timing/index.ts";
import { accountOfArgv, appendProgress, busyJob, cancelRequested, DEFAULT_WAIT_MS, finishJob, heldByOther, jobScope, MAX_WAIT_MS, startJob } from "../jobs/index.ts";
import type { JobRecord } from "../jobs/index.ts";
import { activePlay, BROWSERS_HEAD, capResult, currentToolName, narrowingFlags, FLOW_LIVE_TOOL, forgetPlayScope, gatedToolOf, guideAnswer, handleOf, PLAY_HANDLE_FIELD, playMeta, playRefusal, actingAsOwnerTools, capabilityPlayGateMode, folderOfPlay, namedByPlay, platformOfTool, playGateMode, rememberRouteResult, stepToolsOf, playScope, processPlayScope, renamedTool, touchPlay, withoutHandle, withPlayFooter, withRenamedNote } from "./helpers/index.ts";
import type { PlayScope } from "./helpers/index.ts";
import { isPlatform } from "../../cli/runner/helpers/index.ts";
import type { Platform } from "../../cli/runner/helpers/index.ts";
import { choosePlatform } from "../../platformKit/capability/index.ts";
import { keepWatchers } from "../../platformKit/watcher/index.ts";
import { ensureGraphOwner } from "../../relate/owner/index.ts";
import { capabilityDeps } from "../../cli/capabilities/index.ts";
import { loadConnectionsView } from "../../console/connections/index.ts";
import { gateCall } from "../../platformKit/gates/index.ts";
import type { GateCaller, GateDeps, GatedTool } from "../../platformKit/gates/index.ts";
import { flowRunInput, FLOW_RUN_TOOL } from "./helpers/index.ts";
import { CALL_TOOL, catalog, catalogTools, getAnswer, isCatalogTool, resolveCall, searchAnswer, SEARCH_TOOL } from "../catalog/index.ts";
import { AGENTS_URI, commandTools, CORE_GUIDE, flowArgv, flowOfTool, guardCall, GUIDE_TOOL, GUIDE_TOPICS, guideTool, listUseCases, readUseCase, withUseCases, hasShell, identityOf, legacyArgsTool, parseEnvText, readGuide, SERVER_INSTRUCTIONS, toolsFromCommands, toolsFromFlows } from "./helpers/index.ts";
import type { LogStream } from "./helpers/index.ts";
import type { LogToolInput, ProgressLine, ResultIdentity, ToolResult } from "./types.ts";
import { RESULT_SIZE_META } from "./types.ts";
import { readConsoleEvents } from "../../observability/console/index.ts";
import { relayControl, viewerState } from "../../browser/viewer/index.ts";
import { accountOfArgs, appTools, BROWSER_VIEW_TOOL, httpLocation, isAppTool, MCP_APP_MIME_TYPE, runAppTool, settleLocation, UI_EXTENSION_ID, uiCapable, withBrowserView } from "../apps/browserView/index.ts";
import { browserViewLocation } from "../../cli/browser/index.ts";
import { logIcons } from "../apps/icon.ts";
import { CARDS, cardResources, readCard, withCard } from "../apps/cards.ts";
import { blocksTools, isBlocksTool, runBlocksTool } from "../apps/blocks/client.ts";
import { logMapTool, runLogMap } from "../apps/logMap/client.ts";
import { LOG_MAP_TOOL } from "../apps/logMap/types.ts";
import { aroundReadTool, aroundTool, repliesTool, runAround, runAroundRead, runReplies } from "../apps/mapCards/client.ts";
import { AROUND_READ_TOOL, AROUND_TOOL, REPLIES_TOOL } from "../apps/mapCards/types.ts";
import { kitCardsTool, runKitCards } from "../apps/kitCards/client.ts";
import { KIT_CARDS_TOOL } from "../apps/kitCards/types.ts";
import { hermesAppTag, hermesClient, REPORT_TOOL, reportTool, runReport, runReportCards, saveHermesView, VIEW_TOOL, viewTool } from "../apps/report/index.ts";
import { deferredElicitation, isSignInCall, localSignInSurface, SIGN_IN_INPUT_KEY, SIGN_IN_TOOL, signInCall } from "../apps/signIn/index.ts";
import { answeredAction, argumentsDigest, dualEraTransport, hostAllowed, isModernHttp, statelessHttp, urlInputRequired } from "../stateless/index.ts";
import type { StatelessHandlers } from "../stateless/index.ts";
import { harnessOff } from "../../agentHooks/harness/off/client.ts";
import { resultOfTool } from "../../useCases/router/routeState.ts";

export * from "./helpers/index.ts";
export type { GuardResult, LogTool, LogToolInput } from "./types.ts";
export { MAX_RESULT_CHARS, RESULT_SIZE_META, TOOL_RESULT_SCHEMA } from "./types.ts";

const HARNESS_RESTORE_TOOLS = new Set(["harnessOn", "harnessStatus"]);

function harnessCommands(shell: boolean) {
  const commands = [...toolsFromCommands(COMMANDS, { shell }), ...toolsFromFlows(savedFlows(), { shell })];
  return harnessOff() ? commands.filter((tool) => HARNESS_RESTORE_TOOLS.has(tool.name)) : commands;
}

function harnessRefusal(): CallToolResult {
  return { isError: true, content: [{ type: "text" as const, text: "log harness is off; call harnessOn { by: \"<who>\" } to restore hooks, pushes and tools" }] };
}

export type ReadBrowsers = () => BrowserView[];

function safeViews(read: ReadBrowsers): BrowserView[] {
  try {
    return read();
  } catch {
    return [];
  }
}

export function browserLines(views: BrowserView[]): string[] {
  if (!views.length) return [];
  const where = `${BROWSERS_HEAD}${views.map((v) => `${v.account} on ${v.url || "a page"} (step ${v.step})${v.state ? `, page state ${v.state.id}: ${v.state.what}` : v.failed ? ", its last step failed" : ", no known blocking state"}`).join("; ")}.`;
  const owner = views.find((v) => v.needsOwner)?.needsOwner;
  const next = views.find((v) => v.next)?.next;
  return [where, ...(owner ? [`Needs the owner: ${owner}`] : []), ...(next ? [`Next: call \`${next.tool}\` ${JSON.stringify(next.input)} (rule 79: a known state is resolved, never a reason to stop).`] : [])];
}

function withBrowsers(base: Omit<ToolResult, "browsers" | "next" | "needsOwner">, body: string, isError: boolean, read: ReadBrowsers, images: readonly ToolImage[] = []): CallToolResult {
  const views = safeViews(read);
  const head = browserLines(views);
  const result: ToolResult = { ...base, browsers: views, next: views.find((v) => v.next)?.next ?? null, needsOwner: views.find((v) => v.needsOwner)?.needsOwner ?? null };
  return { isError, content: [{ type: "text", text: head.length ? [...head, "", body].join("\n") : body }, ...images.map((image) => ({ type: "image" as const, data: image.data, mimeType: image.mimeType }))], structuredContent: result as unknown as Record<string, unknown> };
}

const NO_IDENTITY: ResultIdentity = { platform: null, capability: null };

export function withEnvelope(result: CallToolResult, identity: ResultIdentity, read: ReadBrowsers): CallToolResult {
  const text = (result.content ?? []).flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
  const failed = result.isError === true;
  const payload = (result.structuredContent ?? {}) as Record<string, unknown>;
  const code = failed ? (typeof payload.error === "string" ? payload.error : (/^([A-Za-z]\w*):/.exec(text)?.[1] ?? "commandFailed")) : null;
  const views = safeViews(read);
  const envelope: ToolResult = { exit: failed ? 1 : 0, ok: !failed, code, ...identity, stdout: failed ? "" : text, stderr: failed ? text : "", log: [], progress: [], browsers: views, next: views.find((v) => v.next)?.next ?? null, needsOwner: views.find((v) => v.needsOwner)?.needsOwner ?? null };
  return { ...result, structuredContent: { ...payload, ...envelope } as unknown as Record<string, unknown> };
}

function refused(message: string, code: string, read: ReadBrowsers, identity: ResultIdentity = NO_IDENTITY): CallToolResult {
  return withBrowsers({ exit: 1, ok: false, code, ...identity, stdout: "", stderr: message, log: [], progress: [] }, message, true, read);
}

function jsonOf(stdout: string): unknown {
  const text = stdout.trim();
  if (!text.startsWith("{") && !text.startsWith("[")) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export const PLAY_META = "log/play";

export const AGENTS_MD = fileURLToPath(new URL("../../../AGENTS.md", import.meta.url));

export type OnLogLine = (tool: string, stream: LogStream, line: string) => void;

const inFlight = new Set<(entry: LogLine) => void>();

export function savedFlows(): FlowDefinition[] {
  return listFlows().flatMap((name) => {
    const flow = loadFlow(name);
    return flow ? [flow] : [];
  });
}

export class JobCancelled extends Error {
  constructor(id: string) {
    super(`jobCancelled: job ${id} was stopped at its next browser step (jobCancel)`);
  }
}

interface Ran {
  base: Omit<ToolResult, "browsers" | "next" | "needsOwner">;
  text: string;
  cancelled: boolean;
  images: ToolImage[];
}

export interface ToolImage {
  data: string;
  mimeType: string;
}

function runGuarded(name: string, argv: string[], context: Partial<CommandContext>, onLine: OnLogLine, progress: ProgressLine[], job: JobRecord | null, identity: ResultIdentity, signal?: AbortSignal): Promise<Ran> {
  const timed = () => timeCall(name, (call) => runTimed(name, argv, context, onLine, progress, job, call, identity, signal), { account: accountOfArgv(argv) || undefined, job: job?.id });
  return job ? jobScope.run(job.id, timed) : timed();
}

async function runTimed(name: string, argv: string[], context: Partial<CommandContext>, onLine: OnLogLine, progress: ProgressLine[], job: JobRecord | null, call: ActiveCall, identity: ResultIdentity, signal?: AbortSignal): Promise<Ran> {
  const began = performance.now();
  let kept: JobRecord | null = null;
  const out: string[] = [];
  const err: string[] = [];
  const processLog: string[] = [];
  const images: ToolImage[] = [];
  const note = (source: string, line: string) => {
    const entry = { at: new Date().toISOString(), source, line };
    progress.push(entry);
    const holder = job ?? kept;
    if (holder) appendProgress(holder.id, entry);
  };
  const clientCancelled = () => {
    call.attrs.cancelledByClient = true;
    const after = msText(performance.now() - began);
    if (job) {
      onLine(name, "err", `✕ the client cancelled call ${call.callId} after ${after}: job ${job.id} keeps running to its end; follow it with jobStatus { jobId: "${job.id}" }`);
      return;
    }
    kept = startJob({ tool: name, argv, account: accountOfArgv(argv), live: commandOfTool(name)?.live ?? false });
    call.attrs.keptAsJob = kept.id;
    for (const line of progress) appendProgress(kept.id, line);
    onLine(name, "err", `✕ the client cancelled call ${call.callId} after ${after}: it runs to its end so nothing is left half done, and its answer is kept as job ${kept.id}; read it with jobStatus { jobId: "${kept.id}" }`);
  };
  if (signal?.aborted) clientCancelled();
  else signal?.addEventListener("abort", clientCancelled, { once: true });
  const fromProcess = (entry: LogLine) => {
    processLog.push(entry.line);
    note(entry.source, entry.line);
    onLine(name, entry.source, entry.line);
  };
  const send = context.sendInspect ?? defaultSendInspect;
  setLogSink((entry) => inFlight.forEach((listener) => listener(entry)));
  inFlight.add(fromProcess);
  onLine(name, "out", `▶ log ${argv.join(" ")}${job ? `  (job ${job.id})` : ""}  (call ${call.callId})`);
  let code: number;
  let refusal: string | null = null;
  let wroteTo: string | null = null;
  let cancelled = false;
  try {
    code = await runCli(argv, {
      ...context,
      refused: (said) => {
        refusal ??= said;
      },
      wroteTo: (path) => {
        wroteTo = path;
      },
      ...(job
        ? {
            cancelled: () => cancelRequested(job.id),
            sendInspect: (current, action, args, timeoutMs, expect, options) => {
              if (action !== "stop" && cancelRequested(job.id)) throw new JobCancelled(job.id);
              return send(current, action, args, timeoutMs, expect, options);
            },
          }
        : {}),
      out: (line) => {
        out.push(line);
        note("out", line);
        onLine(name, "out", line);
      },
      err: (line) => {
        err.push(line);
        note("err", line);
        onLine(name, "err", line);
      },
      image: (data, mimeType) => {
        images.push({ data, mimeType });
      },
    });
  } catch (error) {
    cancelled = error instanceof JobCancelled;
    err.push(error instanceof Error ? error.message : String(error));
    refusal = cancelled ? "commandFailed" : "crashed";
    code = 1;
  } finally {
    signal?.removeEventListener("abort", clientCancelled);
    inFlight.delete(fromProcess);
    if (inFlight.size === 0) setLogSink(null);
  }
  if (job && !cancelled && code !== 0 && cancelRequested(job.id)) cancelled = true;
  call.attrs.exit = code;
  if (code !== 0) call.attrs.code = refusal ?? "commandFailed";
  const keptJob = kept as JobRecord | null;
  onLine(name, "out", `■ exit ${code} in ${msText(performance.now() - began)} (call ${call.callId}: timing { call: "${call.callId}" } shows where the time went)${keptJob ? `; the client had cancelled it, so its answer is job ${keptJob.id}` : ""}`);
  const text = [out.join("\n"), processLog.length ? `log:\n${processLog.join("\n")}` : "", err.length ? `stderr:\n${err.join("\n")}` : "", `exit ${code}`].filter(Boolean).join("\n\n");
  const stdout = out.join("\n");
  const json = jsonOf(stdout);
  if (keptJob) finishJob(keptJob.id, code === 0 ? "completed" : "failed", { exit: code, ok: code === 0, stdout, stderr: err.join("\n"), cancelledByClient: true }, text);
  const failed = code === 0 ? null : (refusal ?? "commandFailed");
  return { base: { exit: code, ok: code === 0, code: failed, ...identity, stdout, stderr: err.join("\n"), log: processLog, progress, ...(wroteTo ? { db: wroteTo } : {}), ...(json === undefined ? {} : { json }) }, text, cancelled, images };
}

export const gateDeps: Pick<GateDeps, "accounts" | "busy" | "session"> = {
  accounts: () => capabilityDeps.accounts(),
  busy: (account) => heldByOther(busyJob(account), {}),
  session: (account, platform) => {
    try {
      return loadConnectionsView().accounts.find((a) => a.platform === platform && a.name.toLowerCase() === account.trim().replace(/^@/, "").toLowerCase()) ?? null;
    } catch {
      return null;
    }
  },
};

function commandOfTool(name: string) {
  return commandTools(COMMANDS).find((t) => t.tool === name) ?? null;
}

function accountPlatformOf(identity: ResultIdentity, argv: readonly string[]): ResultIdentity {
  if (identity.platform || !identity.capability) return identity;
  const at = argv.indexOf("--account");
  if (at < 0 || !argv[at + 1]) return identity;
  const named = argv.indexOf("--platform");
  const given = named >= 0 && isPlatform(argv[named + 1]) ? argv[named + 1] : undefined;
  try {
    const chosen = choosePlatform(capabilityDeps.accounts(), argv[at + 1], given as Platform | undefined);
    return chosen.ok ? { ...identity, platform: chosen.platform } : identity;
  } catch {
    return identity;
  }
}

function flowIdentity(flow: FlowDefinition): ResultIdentity {
  return { platform: isPlatform(flow.platform) ? flow.platform : null, capability: "flow.run" };
}

export function waitOf(input: LogToolInput | undefined): number {
  const asked = input?.waitMs;
  return typeof asked === "number" && Number.isFinite(asked) ? Math.min(Math.max(0, asked), MAX_WAIT_MS) : DEFAULT_WAIT_MS;
}

function hermesTagged(result: CallToolResult, hermes: boolean, tool: string, input: Record<string, unknown> | undefined): CallToolResult {
  if (!hermes || (result.structuredContent as { drawn?: unknown } | undefined)?.drawn !== true) return result;
  const tag = hermesAppTag(tool, input ?? {});
  return { ...result, content: result.content.map((part, index) => (index === 0 && part.type === "text" ? { ...part, text: `${part.text}\n\n${tag}` } : part)) };
}

export function hermesViewTagged(result: CallToolResult, tool: string, input: LogToolInput | undefined): CallToolResult {
  if ((result.structuredContent as { drawn?: unknown } | undefined)?.drawn !== true) return result;
  const id = saveHermesView({ title: tool, text: tool, result });
  if (!id) return hermesTagged(result, true, tool, input as Record<string, unknown> | undefined);
  const tag = hermesAppTag(tool, (input ?? {}) as Record<string, unknown>, id);
  return { ...result, content: result.content.map((part, index) => (index === 0 && part.type === "text" ? { ...part, text: `${part.text}\n\n${tag}` } : part)) };
}

export function viewCall(name: string, run: () => Promise<CallToolResult>): Promise<CallToolResult> {
  return timeCall(name, async (call) => {
    const result = await run();
    call.attrs.exit = result.isError ? 1 : 0;
    const code = (result.structuredContent as { error?: unknown } | undefined)?.error;
    if (typeof code === "string") call.attrs.code = code;
    return result;
  }, { view: true });
}

export async function runToolCall(
  name: string,
  input: LogToolInput | undefined,
  context: Partial<CommandContext> = {},
  onLine: OnLogLine = () => {},
  readBrowsers: ReadBrowsers = browserViews,
  signal?: AbortSignal,
  appCaller: boolean = browserViewLocation() === "remote",
  scope: PlayScope = processPlayScope(),
  shell: boolean = true,
  caller: Exclude<GateCaller, "cli"> = "mcp",
  client: string = "",
): Promise<CallToolResult> {
  const handle = handleOf(input);
  const given = withoutHandle(input);
  if (harnessOff() && !HARNESS_RESTORE_TOOLS.has(name)) return harnessRefusal();
  const again = (tool: string, next: LogToolInput | undefined, app: boolean = appCaller, by: Exclude<GateCaller, "cli"> = caller) => runToolCall(tool, handle && next ? { ...next, [PLAY_HANDLE_FIELD]: handle } : next, context, onLine, readBrowsers, signal, app, scope, shell, by, client);
  if (renamedTool(name)) return withRenamedNote(name, await again(currentToolName(name), input, appCaller, caller === "mcp" ? "alias" : caller));
  if (isAppTool(name)) return runAppTool(name, given, appCaller || caller === "mcp" || caller === "stateless");
  if (name === AROUND_READ_TOOL) return runAroundRead(given, appCaller || caller === "mcp" || caller === "stateless");
  if (name === REPLIES_TOOL) return runReplies(given);
  const hermes = hermesClient(client);
  if (name === REPORT_TOOL) return viewCall(name, () => runReportCards(given, appCaller, {}, { hermes }));
  if (name === VIEW_TOOL) return viewCall(name, () => runReport(given, appCaller, {}, { hermes }));
  if (isBlocksTool(name)) {
    const result = await viewCall(name, () => runBlocksTool(name, given, appCaller || hermes));
    return hermes ? hermesViewTagged(result, name, given) : result;
  }
  if (name === LOG_MAP_TOOL) {
    const result = await viewCall(name, () => runLogMap(given, appCaller || hermes, undefined, hermes));
    return hermes ? hermesViewTagged(result, LOG_MAP_TOOL, given) : result;
  }
  if (name === AROUND_TOOL) {
    const result = await viewCall(name, () => runAround(given, appCaller));
    return hermes ? hermesViewTagged(result, name, given) : result;
  }
  if (name === KIT_CARDS_TOOL) {
    const result = await viewCall(name, () => runKitCards(given, appCaller || hermes));
    return hermes ? hermesViewTagged(result, name, given) : result;
  }
  if (name === GUIDE_TOOL) {
    const answer = guideAnswer(input, scope, shell);
    const play = answer.play === undefined ? undefined : playMeta(answer.play);
    return { ...(answer.isError ? { isError: true } : {}), content: [{ type: "text", text: answer.text }], ...(play === undefined ? {} : { _meta: { [PLAY_META]: play } }) };
  }
  if (isCatalogTool(name)) {
    const entries = catalog(COMMANDS, savedFlows());
    if (name === CALL_TOOL) {
      const target = resolveCall(entries, given);
      if (!target.ok) return refused(target.message, "inputInvalid", readBrowsers);
      return again(target.tool, target.input, false, caller === "mcp" ? "logCall" : caller);
    }
    const answer = name === SEARCH_TOOL ? searchAnswer(entries, given) : getAnswer(entries, given);
    return withBrowsers({ exit: answer.ok ? 0 : 1, ok: answer.ok, code: answer.ok ? null : "inputInvalid", ...NO_IDENTITY, stdout: answer.text, stderr: answer.ok ? "" : answer.text, log: [], progress: [], json: answer.json }, answer.text, !answer.ok, readBrowsers);
  }
  const { waitMs, ...fields } = given ?? {};
  const flows = savedFlows();
  const gate = (gated: GatedTool) => {
    const { tool, platform, capability } = gated;
    const play = activePlay(scope, handle);
    const pages = listUseCases(capability ? [tool, capability] : [tool]);
    const mode = capabilityPlayGateMode(capability, tool, actingAsOwnerTools(COMMANDS, flows), pages, platform);
    const fits = (u: { id: string; text: string }) => namedByPlay(tool, stepToolsOf([u])) || (platform !== null && folderOfPlay(u.id) === platform) || (capability !== null && namedByPlay(capability, stepToolsOf([u])) && !isPlatform(folderOfPlay(u.id)));
    const refusal = playRefusal(tool, { mode, platform, capability, useCases: pages.filter(fits).map((u) => u.id), play });
    if (!refusal) touchPlay(play);
    return refusal;
  };
  const flowCall = flowOfTool(flows, name);
  if (flowCall) {
    const built = flowRunInput(flowCall.flow, fields as Record<string, unknown>, flowCall.live);
    if (!built.ok) return refused(built.message, "inputInvalid", readBrowsers, flowIdentity(flowCall.flow));
    const ran = await again(flowCall.live ? FLOW_LIVE_TOOL : FLOW_RUN_TOOL, { ...built.input, confirmLive: fields.confirmLive, ...(waitMs === undefined ? {} : { waitMs }) });
    return ran.structuredContent ? { ...ran, structuredContent: { ...ran.structuredContent, ...flowIdentity(flowCall.flow) } } : ran;
  }
  const guard = gateCall(name, given === undefined ? undefined : fields, caller, { commands: COMMANDS, flows, accounts: gateDeps.accounts, play: gate, session: gateDeps.session, busy: gateDeps.busy });
  const entry = guard.entry;
  const identityBase = entry ? identityOf(entry, guard.ok ? guard.argv : []) : NO_IDENTITY;
  const identity = accountPlatformOf(guard.ok && guard.gated.capability && guard.gated.platform ? { ...identityBase, platform: guard.gated.platform } : identityBase, guard.ok ? guard.argv : []);
  if (!guard.ok) return refused(guard.message, guard.code, readBrowsers, identity);
  const progress: ProgressLine[] = [];
  const noted = (result: CallToolResult): CallToolResult => (guard.note ? { ...result, content: [...(result.content ?? []), { type: "text" as const, text: guard.note }] } : result);
  if (!entry || !guard.longRunning) {
    const ran = await runGuarded(name, guard.argv, context, onLine, progress, null, identity, signal);
    const answered = noted(withBrowsers(ran.base, ran.text, ran.base.exit !== 0, readBrowsers, ran.images));
    return name === BROWSER_VIEW_TOOL ? withViewer(answered, input, hermesClient(client)) : name === SIGN_IN_TOOL ? withRelay(answered, input) : answered;
  }
  const account = guard.account;
  const job = startJob({ tool: name, argv: guard.argv, account, live: entry.live });
  const run = runGuarded(name, guard.argv, context, onLine, progress, job, identity, signal).then((ran) => {
    const status = ran.cancelled ? "cancelled" : ran.base.exit === 0 ? "completed" : "failed";
    const done = withBrowsers({ ...ran.base, job: { id: job.id, status, afterLine: progress.length } }, ran.text, ran.base.exit !== 0, readBrowsers);
    finishJob(job.id, status, done.structuredContent as Record<string, unknown>, (done.content as { text: string }[])[0].text);
    return noted(done);
  });
  const wait = waitOf(input);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finished = await Promise.race([run, new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), wait)))]);
  clearTimeout(timer);
  if (finished) return name === SIGN_IN_TOOL ? withRelay(finished, input) : finished;
  const running = `Still running as job ${job.id} (${name}). Follow it with jobStatus { jobId: "${job.id}", afterLine: ${progress.length} } (it waits for new lines), stop it at its next browser step with jobCancel { jobId: "${job.id}" }. Lines so far:\n${progress.map((p) => `${p.at.slice(11, 19)}  ${p.line}`).join("\n") || "(none yet)"}`;
  return withBrowsers({ exit: -1, ok: false, code: null, ...identity, stdout: "", stderr: "", log: [], progress: [...progress], job: { id: job.id, status: "running", afterLine: progress.length } }, running, false, readBrowsers);
}

export function withCallFooter(name: string, input: LogToolInput | undefined, result: CallToolResult, scope: PlayScope = processPlayScope()): CallToolResult {
  const ref = resultOfTool(name, input, result);
  if (ref) rememberRouteResult(scope, ref);
  if (name === GUIDE_TOOL || name === REPORT_TOOL || name === VIEW_TOOL || name === LOG_MAP_TOOL || name === KIT_CARDS_TOOL || name === AROUND_TOOL || name === AROUND_READ_TOOL || name === REPLIES_TOOL || isBlocksTool(name)) return result;
  const target = name === CALL_TOOL ? resolveCall(catalog(COMMANDS, savedFlows()), withoutHandle(input)) : null;
  const tool = target?.ok ? target.tool : currentToolName(name);
  return withPlayFooter(tool, capResult(tool, result, narrowingFlags(commandOfTool(tool)?.form?.flags ?? [])), activePlay(scope, handleOf(input)));
}

async function withRelay(result: CallToolResult, input: LogToolInput | undefined): Promise<CallToolResult> {
  const account = accountOfArgs(input);
  if (result.isError || !account || browserViewLocation() !== "local") return result;
  try {
    const relay = await relayControl(account);
    if (!relay) return result;
    const structured = (result.structuredContent ?? {}) as Record<string, unknown>;
    return { ...result, structuredContent: { ...structured, relay: { origin: relay.origin, control: relay.control, generation: relay.generation, expiresIn: relay.expiresIn } } };
  } catch {
    return result;
  }
}

async function withViewer(result: CallToolResult, input: LogToolInput | undefined, hermes: boolean = false): Promise<CallToolResult> {
  const account = accountOfArgs(input);
  if (result.isError || !account) return result;
  try {
    const view = await viewerState(account);
    const relay = view.generation && browserViewLocation() === "local" ? await relayControl(account).catch(() => null) : null;
    return withBrowserView(result, view, undefined, hermes, relay);
  } catch {
    return result;
  }
}

export interface LogMcpOptions {
  logDir?: string | null;
  playOwner?: string;
  watchFlows?: boolean;
  readBrowsers?: ReadBrowsers;
}

export function createLogMcpServer(context: Partial<CommandContext> = {}, options: LogMcpOptions = {}): Server {
  const server = new Server(
    { name: "log", version: "0.1.0", icons: logIcons() },
    { capabilities: { tools: { listChanged: true }, logging: {}, resources: {} }, instructions: SERVER_INSTRUCTIONS },
  );
  const logDir = options.logDir === undefined ? liveLogDir() : options.logDir;
  const scope = options.playOwner ? playScope(options.playOwner) : processPlayScope();
  const onLine: OnLogLine = (tool, stream, line) => {
    if (logDir) appendLiveLine(logDir, tool, stream, line);
    server.sendLoggingMessage({ level: stream === "err" ? "warning" : "info", logger: `log.${tool}.${stream}`, data: line }).catch(() => {});
  };
  server.oninitialized = () => {
    const client = server.getClientVersion();
    onLine("mcp", "out", `client ${client?.name ?? "unknown"} ${client?.version ?? ""}: ${hasShell(client?.name) ? "has a shell, so long tools say to Monitor the live log" : "no shell, so long tools say to read each result's progress and browsers"}`);
  };
  const listedFor = new Map<string, ListToolsResult>();
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const shell = hasShell(server.getClientVersion()?.name);
    const off = harnessOff();
    const capable = uiCapable(server.getClientCapabilities());
    const cards = cardsOnly();
    const key = `${shell}|${off}|${capable}|${cards}`;
    const kept = listedFor.get(key);
    if (kept) return kept;
    const tools = harnessCommands(shell);
    const answer = cards
      ? { tools: cardTools(capable) }
      : off
      ? { tools: tools.map((tool) => ({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> })) }
      : (() => {
          const listed = [guideTool(), ...catalogTools(), ...withUseCases(tools, listUseCases(tools.map((t) => t.name)))];
          const sized = listed.map((tool) => ({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> }));
          const report = { ...reportTool(), _meta: { ...RESULT_SIZE_META } as Record<string, unknown> };
          const genui = [viewTool(), ...blocksTools(), logMapTool(), kitCardsTool(), aroundTool(), repliesTool()].map((tool) => withCard({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> }, capable));
          return { tools: [...sized.map((tool) => withCard(tool, capable)), withCard(report, capable), ...genui, ...[...appTools(), aroundReadTool()].map((tool) => ({ ...tool, _meta: { ...tool._meta, ...RESULT_SIZE_META } }))] };
        })();
    listedFor.set(key, answer as ListToolsResult);
    return answer;
  });
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      { uri: AGENTS_URI, name: "AGENTS.md", description: "The owner's rules for log-cli, every one numbered and dated, the newest at the bottom. Every tool's description cites the ones it falls under.", mimeType: "text/markdown" },
      ...cardResources(uiCapable(server.getClientCapabilities())),
    ],
  }));
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const card = await readCard(request.params.uri);
    if (card) return card;
    if (request.params.uri !== AGENTS_URI) throw new Error(`No resource ${request.params.uri} (the resources are ${[AGENTS_URI, ...CARDS.map((each) => each.uri)].join(", ")})`);
    return { contents: [{ uri: AGENTS_URI, mimeType: "text/markdown", text: readFileSync(AGENTS_MD, "utf8") }] };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const input = request.params.arguments as LogToolInput | undefined;
    const run = (given: LogToolInput | undefined) => runToolCall(request.params.name, given, context, onLine, options.readBrowsers ?? browserViews, extra.signal, uiCapable(server.getClientCapabilities()), scope, hasShell(server.getClientVersion()?.name), "mcp", server.getClientVersion()?.name ?? "");
    const result = isSignInCall(request.params.name) ? await signInCall(input, run, localSignInSurface(server.getClientCapabilities(), (params) => extra.sendRequest({ method: "elicitation/create", params }, ElicitResultSchema))) : await run(input);
    if (request.params.name === "harnessOn" || request.params.name === "harnessOff") server.sendToolListChanged().catch(() => {});
    return withCallFooter(request.params.name, input, result, scope);
  });
  if (options.playOwner) {
    const owner = options.playOwner;
    const close = server.onclose;
    server.onclose = () => {
      forgetPlayScope(owner);
      close?.();
    };
  }
  if (options.watchFlows !== false && existsSync(FLOWS_DIR)) {
    let pending: ReturnType<typeof setTimeout> | null = null;
    try {
      const watcher = watch(FLOWS_DIR, () => {
        if (pending) clearTimeout(pending);
        pending = setTimeout(() => server.sendToolListChanged().catch(() => {}), 300);
      });
      const close = server.onclose;
      server.onclose = () => {
        watcher.close();
        close?.();
      };
    } catch {
    }
  }
  return server;
}

export const STATELESS_SERVER_INFO = { name: "log", version: "0.1.0" } as const;

export interface StatelessLogOptions extends LogMcpOptions {
  scope?: PlayScope;
  principal?: string;
  stateKey?: Uint8Array;
}

const CARD_COMMANDS = new Set(["browserView"]);

export function cardsOnly(env: Record<string, string | undefined> = process.env): boolean {
  return env.LOG_MCP_TOOLS === "cards";
}

function cardTools(capable = true): Record<string, unknown>[] {
  const sized = (tool: object) => ({ ...tool, _meta: { ...((tool as { _meta?: Record<string, unknown> })._meta ?? {}), ...RESULT_SIZE_META } as Record<string, unknown> });
  const opens = harnessCommands(false).filter((tool) => CARD_COMMANDS.has(tool.name)).map((tool) => withCard(sized(tool) as never, capable));
  return [...opens, withCard(sized(reportTool()) as never, capable), ...[viewTool(), ...blocksTools(), logMapTool(), kitCardsTool(), aroundTool(), repliesTool()].map((tool) => withCard(sized(tool) as never, capable)), ...[...appTools(), aroundReadTool()].map(sized)] as unknown as Record<string, unknown>[];
}

export function statelessTools(): Record<string, unknown>[] {
  if (cardsOnly()) return cardTools();
  const commands = harnessCommands(false);
  if (harnessOff()) return commands.map((tool) => ({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> })) as unknown as Record<string, unknown>[];
  const listed = [guideTool(), ...catalogTools(), ...withUseCases(commands, listUseCases(commands.map((t) => t.name)))];
  const sized = listed.map((tool) => withCard({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> }));
  return [...sized, withCard({ ...reportTool(), _meta: { ...RESULT_SIZE_META } as Record<string, unknown> }), ...[viewTool(), ...blocksTools(), logMapTool(), kitCardsTool(), aroundTool(), repliesTool()].map((tool) => withCard({ ...tool, _meta: { ...RESULT_SIZE_META } as Record<string, unknown> })), ...[...appTools(), aroundReadTool()].map((tool) => ({ ...tool, _meta: { ...tool._meta, ...RESULT_SIZE_META } }))] as unknown as Record<string, unknown>[];
}

export function statelessLogHandlers(context: Partial<CommandContext> = {}, options: StatelessLogOptions = {}): StatelessHandlers {
  const logDir = options.logDir === undefined ? liveLogDir() : options.logDir;
  const onLine: OnLogLine = (tool, stream, line) => {
    if (logDir) appendLiveLine(logDir, tool, stream, line);
  };
  const scope = options.scope ?? processPlayScope();
  const principal = options.principal ?? "local";
  const stateKey = options.stateKey ?? randomBytes(32);
  return {
    serverInfo: { ...STATELESS_SERVER_INFO, icons: logIcons() },
    instructions: SERVER_INSTRUCTIONS,
    capabilities: { tools: {}, resources: {}, extensions: { [UI_EXTENSION_ID]: { mimeTypes: [MCP_APP_MIME_TYPE] } } },
    listTools: async () => statelessTools(),
    listResources: async () => [{ uri: AGENTS_URI, name: "AGENTS.md", description: "The owner's rules for log-cli, every one numbered and dated, the newest at the bottom. Every tool's description cites the ones it falls under.", mimeType: "text/markdown" }, ...cardResources(true)],
    readResource: async (uri) => {
      const card = await readCard(uri);
      if (card) return card as unknown as Record<string, unknown>;
      if (uri !== AGENTS_URI) return null;
      return { contents: [{ uri: AGENTS_URI, mimeType: "text/markdown", text: readFileSync(AGENTS_MD, "utf8") }] };
    },
    callTool: async (params, caller) => {
      const input = params.arguments as LogToolInput | undefined;
      const run = (given: LogToolInput | undefined) => runToolCall(params.name, given, context, onLine, options.readBrowsers ?? browserViews, caller.signal, uiCapable(caller.capabilities), scope, hasShell(caller.clientInfo?.name), "stateless", caller.clientInfo?.name ?? "");
      if (!isSignInCall(params.name)) return withCallFooter(params.name, input, await run(input), scope);
      const expect = { tool: params.name, digest: argumentsDigest(withoutHandle(input)), principal, key: SIGN_IN_INPUT_KEY };
      const answered = answeredAction(caller, expect, stateKey);
      const deferred = deferredElicitation(answered);
      const result = await signInCall(input, run, localSignInSurface(caller.capabilities, (asked) => deferred.elicit(asked.url, asked.message, asked.elicitationId ?? "")));
      const asked = deferred.asked();
      if (asked && answered === null) return urlInputRequired(expect, asked.url, asked.message, stateKey);
      return withCallFooter(params.name, input, result, scope);
    },
  };
}

function loadEnv(root: string): void {
  process.chdir(root);
  const envPath = join(root, ".env.local");
  if (existsSync(envPath)) {
    for (const [key, value] of Object.entries(parseEnvText(readFileSync(envPath, "utf8")))) process.env[key] ??= value;
  }
}

export async function startLogMcpServer(root: string): Promise<void> {
  loadEnv(root);
  console.log = console.error;
  console.info = console.error;
  settleLocation("local");
  if (!cardsOnly()) {
    try {
      ensureGraphOwner(root);
    } catch {}
    setTimeout(() => keepWatchers(root), 0);
  }
  await createLogMcpServer().connect(dualEraTransport(new StdioServerTransport(), statelessLogHandlers()));
}

export interface LogMcpHttpOptions {
  host?: string;
  port?: number;
  token?: string | null;
  context?: Partial<CommandContext>;
  server?: LogMcpOptions;
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

function authorized(request: Request, token: string | null): boolean {
  if (!token) return true;
  const given = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function serveLogMcpHttp(options: LogMcpHttpOptions = {}): { url: string; stop: () => void } {
  const host = options.host ?? "127.0.0.1";
  const token = options.token ?? null;
  if (!LOOPBACK.has(host) && !token) throw new Error(`log MCP over HTTP on ${host} needs a token: set LOG_MCP_TOKEN (only loopback runs without one)`);
  const sessions = new Map<string, WebStandardStreamableHTTPServerTransport>();
  const stateless = statelessLogHandlers(options.context ?? {}, { ...(options.server ?? {}), scope: playScope("http:stateless"), principal: "http" });
  const rebinding = !LOOPBACK.has(host);
  const allowedHosts = () => (LOOPBACK.has(host) ? ["127.0.0.1", "localhost", "[::1]"].flatMap((h) => [h, `${h}:${server.port}`]) : [host, `${host}:${server.port}`]);
  const server = Bun.serve({
    hostname: host,
    port: options.port ?? 7337,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/api/console/events") {
        const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
        if (!token || !authorized(request, token)) return Response.json({ error: "consoleWorkspaceAccessDenied" }, { status: 401, headers });
        if (request.method !== "GET") return Response.json({ error: "consoleMethodNotAllowed" }, { status: 405, headers: { ...headers, Allow: "GET" } });
        try {
          return Response.json(readConsoleEvents(), { headers });
        } catch {
          return Response.json({ error: "consoleWorkspaceUnavailable" }, { status: 503, headers });
        }
      }
      if (url.pathname !== "/mcp") return new Response("Not found: the MCP endpoint is /mcp", { status: 404 });
      if (!authorized(request, token)) return new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
      if (request.method === "POST") {
        const body = await request.clone().json().catch(() => undefined);
        if (isModernHttp(request.headers, body)) {
          if (rebinding && !hostAllowed(request.headers, allowedHosts())) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Host or Origin not allowed" } }, { status: 403 });
          return statelessHttp(request.headers, body, stateless, request.signal);
        }
      }
      const id = request.headers.get("mcp-session-id");
      let transport = id ? sessions.get(id) : undefined;
      if (id && !transport) return Response.json({ jsonrpc: "2.0", error: { code: -32001, message: "Session not found: initialize again" }, id: null }, { status: 404 });
      if (!transport) {
        const fresh: WebStandardStreamableHTTPServerTransport = new WebStandardStreamableHTTPServerTransport({
          sessionIdGenerator: () => crypto.randomUUID(),
          onsessioninitialized: (sessionId) => void sessions.set(sessionId, fresh),
          onsessionclosed: (sessionId) => void sessions.delete(sessionId),
          enableDnsRebindingProtection: rebinding,
          allowedHosts: allowedHosts(),
        });
        await createLogMcpServer(options.context ?? {}, { ...(options.server ?? {}), playOwner: `http:${crypto.randomUUID()}` }).connect(fresh);
        transport = fresh;
      }
      return transport.handleRequest(request);
    },
  });
  return { url: `http://${host}:${server.port}/mcp`, stop: () => server.stop(true) };
}

export async function startLogMcpHttp(root: string, options: { host?: string; port?: number }): Promise<void> {
  loadEnv(root);
  settleLocation(httpLocation(options.host ?? "127.0.0.1", Boolean(process.env.LOG_MCP_TOKEN)));
  const served = serveLogMcpHttp({ ...options, token: process.env.LOG_MCP_TOKEN || null });
  const how = process.env.LOG_MCP_TOKEN ? "the static bearer token" : "loopback, no token";
  console.error(`log MCP over HTTP: ${served.url} (${how})`);
  await new Promise(() => {});
}
