import "../../widgetKit/jitless.ts";
import { App, applyDocumentTheme, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";
import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { biggerView } from "../../widgetKit/condensed/bigger.ts";
import { mountCondensed } from "../../widgetKit/condensed/index.ts";
import type { CondensedBadge } from "../../widgetKit/condensed/types.ts";
import { drawBlob, jpegBlob, readCast } from "./cast.ts";
import { broadcastLink, liveClaim } from "./liveClaim.ts";
import type { LiveClaim } from "./liveClaim.ts";
import { cardActions, ERROR_TITLES, RELAY_GIVE_UP, stillOpening, TRY_AGAIN, frameModel, ICONS, MOVED_NOTE, MOVED_TITLE, mountBrowserFrame, PHASE_NOTES, phaseLabel, pullFailure, SHOW_HERE, signInStatus, viewStatus } from "./view.ts";
import type { FramePhase } from "./view.ts";
import { callsUnavailable, relayInput, relayOf, relayState, relayStreamUrl } from "./relayLink.ts";
import type { RelayControl } from "./relayLink.ts";
import { connectVoxl, voxlSupported } from "./voxl.ts";
import type { VoxlConnection, VoxlStream } from "./voxl.ts";


type Phase = "browserMissing" | "viewerUnavailable" | "signInRequired" | "needsAttention" | "busy" | "ready";
interface View {
  account: string;
  platform?: string | null;
  browser?: { name: string; label: string; logo: string | null } | null;
  phase: Phase;
  needsHuman: boolean;
  generation: string | null;
  revision: string | null;
  pageState: string | null;
  address: string | null;
  width: number | null;
  height: number | null;
  canInteract: boolean;
  ownerDriven?: boolean;
  signIn?: "open" | "signedIn" | null;
  location: "local" | "remote";
  streamKind: "voxl" | "cast" | "frames" | "none";
}
type Input = { type: "click"; x: number; y: number } | { type: "text"; text: string } | { type: "key"; key: string } | { type: "scroll"; deltaY: number };
interface ToolAnswer {
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

function pageJson<T>(id: string): Record<string, T> {
  try {
    return JSON.parse(document.getElementById(id)?.textContent ?? "{}") as Record<string, T>;
  } catch {
    return {};
  }
}

const LOGOS = pageJson<string>("browserLogos");
const PLATFORM_ICONS = pageJson<CondensedBadge & { label: string }>("platformIcons");

const root = document.getElementById("app") as HTMLElement;
const frame = mountBrowserFrame(root, {
  onAction: (id) => {
    if (id === "done") void done();
    if (id === "close") void closeBrowser();
    if (id === "full") void setMode(state.mode === "fullscreen" ? "inline" : "fullscreen");
    if (id === "pip") void setMode("pip");
    if (id === "here") showHere();
    if (id === "retry") retryRelay();
  },
  onPoint: (fx, fy) => {
    if (!state.view?.canInteract) return;
    state.hasControl = true;
    enqueue({ type: "click", ...pagePoint(fx, fy) });
    render();
  },
  onText: (text) => enqueue({ type: "text", text }),
  onKey: (key) => enqueue({ type: "key", key }),
  onScroll: (deltaY) => {
    const last = state.queue[state.queue.length - 1];
    if (last && last.type === "scroll") last.deltaY = Math.max(-1200, Math.min(1200, last.deltaY + deltaY));
    else enqueue({ type: "scroll", deltaY });
  },
  onTake: () => {
    state.hasControl = true;
    render();
  },
});
frame.tools.innerHTML = `<button class="lbvIcon" type="button" data-action="pip" data-ref="pip" title="Picture in picture" aria-label="Picture in picture" hidden>${ICONS.pip}</button><button class="lbvIcon" type="button" data-action="full" data-ref="full" title="Full screen" aria-label="Full screen" hidden>${ICONS.expand}</button>`;
const tool = (name: string) => frame.tools.querySelector(`[data-ref="${name}"]`) as HTMLButtonElement;
const canvas = frame.canvas;

type Source = "cast" | "pull" | "voxl" | null;
const state: { account: string | null; view: View | null; revision: string | null; live: boolean; hasControl: boolean; pending: boolean; queue: Input[]; stream: VoxlStream | null; voxl: VoxlConnection | null; finished: boolean; closed: boolean; autoMode: boolean; mode: string; streamAsked: boolean; seq: number; cast: AbortController | null; castTried: boolean; looping: boolean; torn: boolean; frames: number; source: Source; stateAt: number; error: string | null; castAt: number; moved: boolean; visible: boolean; claim: LiveClaim | null; relay: RelayControl | null; noCalls: boolean; reconnects: number; failure: string | null; stage: string; signedIn: boolean } = {
  account: null, view: null, revision: null, live: false, hasControl: false, pending: false, queue: [], stream: null, voxl: null, finished: false, closed: false, autoMode: false, mode: "inline", streamAsked: false, seq: 0, cast: null, castTried: false, looping: false, torn: false, frames: 0, source: null, stateAt: 0, error: null, castAt: 0, moved: false, visible: true, claim: null, relay: null, noCalls: false, reconnects: 0, failure: null, signedIn: false, stage: "Waiting for Claude to hand this card log's answer",
};
const MOUNTED = `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
const STATE_EVERY_MS = 1000;
const IDLE_MS = 1500;
const CAST_FIRST_MS = 5000;

const app = new App({ name: "logBrowserView", version: "1.0.0" }, { availableDisplayModes: ["inline", "fullscreen", "pip"] }, { autoResize: true });

const card = mountCondensed({ layout: "flow", opened: unfold, folded: foldUp });
const bigger = biggerView(app, card);

let wake: () => void = () => undefined;

function unfold(): void {
  wake();
  if (!state.moved) bigger.ask();
  render();
  void loop();
}

function foldUp(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  bigger.leave();
  pause();
  state.live = false;
  render();
}

function drawSmall({ status, cover, accountLine }: ReturnType<typeof frameModel>): void {
  if (!card.small()) return;
  const { view, account, error, moved, signedIn } = state;
  if (!view && !moved && !signedIn && !error) return card.wait(account ?? "Live browser", "Opening\u2026");
  const app = view?.platform ? PLATFORM_ICONS[view.platform] : undefined;
  const phase = view?.phase as FramePhase | undefined;
  const settled = moved || signedIn || Boolean(error);
  const label = settled || !phase ? status.text : phaseLabel(phase, false);
  const note = settled || !phase ? cover.note : phase === "signInRequired" ? "Press to open the page and sign in." : PHASE_NOTES[phase];
  card.say({ title: app ? `${app.label} browser` : "Live browser", where: accountLine || account, lines: [{ text: [label, note].filter(Boolean).join(". ").replace(/([.?!\u2026])\. /g, "$1 ") }], face: app ? { app } : null });
  bigger.settle();
}

function toast(code: string): void {
  frame.toast(ERROR_TITLES[code] ?? "The browser operation failed.", ERROR_TITLES[code] ? "" : code);
}

function modes(): string[] {
  return app.getHostContext()?.availableDisplayModes ?? [];
}

function render(): void {
  const view = state.view;
  const moved = state.moved;
  const phase = moved ? null : (view?.phase ?? null);
  const retry = state.relay && state.reconnects > 0 ? { attempt: state.reconnects, reason: state.failure ?? "no picture came back", origin: state.relay.origin } : null;
  const status = viewStatus(view, state.live, state.error, retry);
  const signing = signInStatus(view, state.signedIn);
  const stuck = Boolean(retry) && status.failed && !state.error;
  const browser = view?.browser ? { ...view.browser, logo: LOGOS[view.browser.name] ?? null } : null;
  const model = frameModel({
    platform: view?.platform ?? null,
    account: view?.account ?? state.account,
    pageState: view?.pageState ?? null,
    browser,
    phase: phase as FramePhase | null,
    live: moved ? false : state.live,
    connecting: moved || state.signedIn ? false : status.connecting,
    failed: moved ? false : status.failed,
    label: moved ? MOVED_TITLE : (signing?.label ?? status.label),
    note: moved ? MOVED_NOTE : (signing?.note ?? status.note ?? (status.connecting ? state.stage : null)),
    coverActions: moved ? [{ id: "here", label: SHOW_HERE, icon: "screen", primary: true }] : stuck ? [{ id: "retry", label: TRY_AGAIN, icon: "screen", primary: true }] : [],
    address: view?.address ?? null,
    generation: view?.generation ?? null,
    canNavigate: false,
    canGoBack: false,
    canInteract: Boolean(view?.canInteract),
    hasControl: state.hasControl,
    actions: cardActions({ hasView: Boolean(view), running: Boolean(view) && view?.phase !== "browserMissing" && view?.phase !== "viewerUnavailable", ownerDriven: view?.ownerDriven === true, closed: state.closed, finished: state.finished, pending: state.pending }),
    mode: state.mode,
  });
  frame.paint(model);
  drawSmall(model);
  root.dataset.source = state.source ?? "";
  root.dataset.frames = String(state.frames);
  root.dataset.error = state.error ?? "";
  const available = modes();
  tool("full").hidden = !available.includes("fullscreen");
  tool("pip").hidden = !available.includes("pip") || state.mode === "pip";
  tool("full").innerHTML = state.mode === "fullscreen" ? ICONS.shrink : ICONS.expand;
}

const CALL_TIMEOUT_MS = 10_000;
const RELAY_TO_CALLS = 2;

function setStage(text: string): void {
  if (state.stage === text) return;
  state.stage = text;
  try {
    render();
  } catch {
    root.dataset.stage = text;
  }
}

async function call(name: string, args: Record<string, unknown>): Promise<ToolAnswer> {
  setStage(`Asking log through Claude (${name})`);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Claude didn't pass this card's ${name} call to log within ${CALL_TIMEOUT_MS / 1000} s`)), CALL_TIMEOUT_MS);
  });
  try {
    return withStructured((await Promise.race([app.callServerTool({ name, arguments: args }), late])) as ToolAnswer);
  } catch (error) {
    if (callsUnavailable(error) || (error instanceof Error && error.message.startsWith("Claude didn't pass"))) state.noCalls = true;
    setStage(`Claude didn't pass the card's call to log: ${failureText(error)}`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function relayFor(view: View | null): RelayControl | null {
  if (!state.relay) return null;
  if (!view?.generation) return state.relay;
  return state.relay.generation === view.generation ? state.relay : null;
}

function adoptRelayView(given: Partial<View> | null): void {
  if (!given || typeof given.phase !== "string") return;
  const base = state.view;
  adopt({ ...(base ?? {}), ...given, location: base?.location ?? "local", streamKind: given.generation ? "cast" : "none", platform: base?.platform ?? null, browser: base?.browser ?? null, signIn: given.signIn ?? null } as View);
}

function relayRefused(error: string | null): void {
  if (error === "browserAccessDenied") state.relay = null;
}

function errorOf(answer: ToolAnswer): string {
  const error = answer.structuredContent?.error;
  return typeof error === "string" ? error : "browserViewerUnavailable";
}

async function drawFrame(blob: Blob, source: Source): Promise<void> {
  await drawBlob(canvas, blob);
  state.frames++;
  state.reconnects = 0;
  state.failure = null;
  state.source = source;
  state.error = null;
  root.dataset.frames = String(state.frames);
  root.dataset.source = source ?? "";
}

function adopt(view: View | null): void {
  if (!view) return;
  const restarted = state.view?.generation !== view.generation;
  state.view = view;
  if (restarted) {
    state.live = false;
    state.hasControl = false;
    state.revision = view.revision;
    state.stream = null;
    state.streamAsked = false;
    state.seq = 0;
    state.castTried = false;
    stopVoxl();
    stopCast();
  }
  if (view.revision && !state.pending) state.revision = view.revision;
  if (view.signIn) state.signedIn = view.signIn === "signedIn";
  if (state.signedIn && !view.generation && !state.finished) void tellSignedIn();
  if (view.phase === "signInRequired" && !state.autoMode && !card.small() && modes().includes("fullscreen")) {
    state.autoMode = true;
    void setMode("fullscreen");
  }
}

function stopVoxl(): void {
  state.voxl?.close();
  state.voxl = null;
}

function startVoxl(): void {
  if (state.voxl || !state.stream || !voxlSupported()) return;
  state.voxl = connectVoxl(state.stream, canvas, () => {
    if (!state.live) {
      state.live = true;
      render();
    }
  }, () => {
    state.voxl = null;
    state.stream = null;
    render();
  });
}

function stopCast(): void {
  state.cast?.abort();
  state.cast = null;
}

function startCast(url: string): void {
  stopCast();
  const control = new AbortController();
  state.cast = control;
  state.castAt = Date.now();
  let drawn = 0;
  void readCast(url, control.signal, async (blob) => {
    await drawFrame(blob, "cast");
    drawn++;
    if (!state.live) {
      state.live = true;
      render();
    }
  })
    .catch((error: unknown) => {
      if (error instanceof Error && error.message === "browserStreamReplaced" && state.cast === control) moveAway();
      else if (!control.signal.aborted) {
        state.failure = failureText(error);
        setStage(`The stream stopped: ${state.failure}`);
      }
    })
    .finally(() => {
      if (state.cast !== control) return;
      state.cast = null;
      if (drawn > 0 && !control.signal.aborted) window.setTimeout(() => (state.castTried = false), 1000);
      render();
      void loop();
    });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function running(): boolean {
  return Boolean(state.account) && !state.torn && !state.finished && !state.moved && state.visible && !document.hidden;
}

function pause(): void {
  stopVoxl();
  stopCast();
  state.castTried = false;
  state.streamAsked = false;
  state.stream = null;
  state.queue = [];
}

function moveAway(): void {
  if (state.moved) return;
  state.moved = true;
  state.live = false;
  pause();
  render();
}

function showHere(): void {
  state.claim?.reclaim(Date.now());
  state.moved = false;
  state.error = null;
  render();
  void loop();
}

function claimFor(account: string): void {
  if (state.claim) return;
  const link = broadcastLink();
  if (!link) return;
  state.claim = liveClaim({ account, id: MOUNTED, born: Number(MOUNTED.slice(0, 13)) }, link, (moved) => {
    if (moved) moveAway();
  });
}

async function refreshState(): Promise<void> {
  const relay = relayFor(state.view);
  if (relay && state.account) {
    const answer = await relayState<View>(relay, state.account);
    state.stateAt = Date.now();
    if (answer.ok) adoptRelayView(answer.view);
    else relayRefused(answer.error);
    return;
  }
  const answer = await call("browserViewDone", { account: state.account });
  state.stateAt = Date.now();
  adopt((answer.structuredContent?.view as View | undefined) ?? null);
}

async function pull(view: View): Promise<void> {
  const withState = Date.now() - state.stateAt >= STATE_EVERY_MS;
  const answer = await call("browserViewFrame", { account: state.account, generation: view.generation, after: state.seq, withState });
  if (answer.isError) {
    const failure = pullFailure(errorOf(answer));
    state.live = false;
    state.error = failure.error;
    render();
    if (failure.error) await sleep(IDLE_MS);
    if (failure.refresh) await refreshState();
    return;
  }
  const frame = answer.structuredContent as { data: string; revision: string; seq?: number; source?: string; view: View | null };
  const seq = typeof frame.seq === "number" ? frame.seq : 0;
  if (seq === 0 || seq !== state.seq || !state.live) await drawFrame(jpegBlob(frame.data), "pull");
  state.seq = seq;
  if (!state.pending) state.revision = frame.revision;
  state.live = true;
  state.error = null;
  if (withState) state.stateAt = Date.now();
  adopt(frame.view);
  if (seq === 0) await sleep(250);
}

async function step(): Promise<void> {
  const view = state.view;
  if (card.small()) {
    await refreshState();
    if (card.small()) await Promise.race([sleep(IDLE_MS), new Promise<void>((resolve) => (wake = resolve))]);
    return;
  }
  if (!view?.generation) {
    await refreshState();
    if (!state.view?.generation) await sleep(IDLE_MS);
    return;
  }
  if (view.streamKind === "voxl" && !state.stream && !state.streamAsked && voxlSupported()) {
    state.streamAsked = true;
    const answer = await call("browserViewStream", { account: state.account, generation: view.generation });
    const stream = answer.structuredContent?.stream as VoxlStream | undefined;
    if (!answer.isError && stream?.kind === "voxl") state.stream = stream;
    return;
  }
  if (state.stream && voxlSupported()) {
    startVoxl();
    state.source = "voxl";
    await refreshState();
    await sleep(STATE_EVERY_MS);
    return;
  }
  if (view.streamKind === "cast" && !state.castTried && typeof fetch === "function" && relayFor(view) && state.account) {
    state.castTried = true;
    setStage(`Opening the stream at ${relayFor(view)!.origin}`);
    startCast(relayStreamUrl(relayFor(view)!, state.account));
    return;
  }
  if (view.streamKind === "cast" && !state.castTried && typeof fetch === "function") {
    state.castTried = true;
    const answer = await call("browserViewStream", { account: state.account, generation: view.generation });
    const stream = answer.structuredContent?.stream as { kind?: string; url?: string } | undefined;
    if (!answer.isError && stream?.kind === "cast" && typeof stream.url === "string") startCast(stream.url);
    return;
  }
  if (state.cast && !state.live && Date.now() - state.castAt > CAST_FIRST_MS) {
    stopCast();
    return;
  }
  if (state.cast) {
    await refreshState();
    await sleep(STATE_EVERY_MS);
    return;
  }
  if (relayFor(view)) {
    await backoff();
    return;
  }
  await pull(view);
}

function networkFailure(error: unknown): boolean {
  return error instanceof TypeError || /Failed to fetch|NetworkError|network|aborted|ECONNRESET|socket/i.test(error instanceof Error ? error.message : String(error));
}

function failureText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

function gaveUp(): boolean {
  return Boolean(state.relay) && state.reconnects >= RELAY_GIVE_UP && !stillOpening(state.failure);
}

function retryRelay(): void {
  state.reconnects = 0;
  state.failure = null;
  state.castTried = false;
  render();
  void loop();
}

async function backoff(): Promise<void> {
  state.reconnects++;
  state.castTried = false;
  if (state.relay && !state.noCalls && state.reconnects >= RELAY_TO_CALLS && !stillOpening(state.failure)) {
    const origin = state.relay.origin;
    state.relay = null;
    state.reconnects = 0;
    stopCast();
    setStage(`Can't reach ${origin} from this card (${state.failure ?? "no answer"}); showing the browser through log's own calls instead`);
    return;
  }
  render();
  if (gaveUp()) return;
  await sleep(Math.min(10_000, 500 * 2 ** Math.min(state.reconnects, 5)));
}

async function loop(): Promise<void> {
  if (state.looping) return;
  state.looping = true;
  try {
    while (running() && !gaveUp()) {
      try {
        await step();
        render();
      } catch (error) {
        state.live = false;
        if (state.relay && networkFailure(error)) {
          state.error = null;
          state.failure = failureText(error);
          stopCast();
          render();
          await backoff();
          continue;
        }
        if (state.noCalls && !state.relay) {
          moveAway();
          break;
        }
        state.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
        try {
          render();
        } catch {
          root.dataset.error = state.error;
        }
        await sleep(IDLE_MS);
      }
    }
  } finally {
    state.looping = false;
  }
  if (!running()) stopCast();
  render();
}

async function pump(): Promise<void> {
  if (state.pending || !state.queue.length || !state.view?.canInteract || !state.account) return;
  const event = state.queue.shift()!;
  state.pending = true;
  render();
  try {
    const relay = relayFor(state.view);
    if (relay) {
      const sent = await relayInput<View>(relay, state.account, state.revision, event);
      state.pending = false;
      if (sent.ok) adoptRelayView(sent.view);
      else {
        state.queue = [];
        relayRefused(sent.error);
        toast(sent.error ?? "browserViewerUnavailable");
      }
      if (state.queue.length) window.setTimeout(() => void pump(), state.queue[0]?.type === "text" ? 120 : 0);
      void loop();
      return;
    }
    const answer = await call("browserViewInput", { account: state.account, generation: state.view.generation, revision: state.revision, event });
    if (answer.isError) {
      state.queue = [];
      toast(errorOf(answer));
    } else {
      const view = answer.structuredContent?.view as View | undefined;
      state.pending = false;
      adopt(view ?? null);
    }
  } catch {
    state.queue = [];
    toast("browserViewerUnavailable");
  } finally {
    state.pending = false;
    render();
  }
  if (state.queue.length) window.setTimeout(() => void pump(), state.queue[0]?.type === "text" ? 120 : 0);
  void loop();
}

function enqueue(input: Input): void {
  if (!state.live || !state.view?.canInteract || state.queue.length >= 100) return;
  const last = state.queue.at(-1);
  if (input.type === "text" && last?.type === "text" && last.text.length + input.text.length <= 2048) last.text += input.text;
  else state.queue.push(input);
  void pump();
}

function pagePoint(fx: number, fy: number): { x: number; y: number } {
  const seen = state.voxl && state.stream ? state.stream.window : { left: 0, top: 0, width: canvas.width, height: canvas.height };
  const width = state.view?.width || seen.width;
  const height = state.view?.height || seen.height;
  return { x: ((fx * canvas.width - seen.left) / seen.width) * width, y: ((fy * canvas.height - seen.top) / seen.height) * height };
}

async function setMode(mode: "inline" | "fullscreen" | "pip"): Promise<void> {
  if (!modes().includes(mode)) return;
  try {
    const answer = await app.requestDisplayMode({ mode });
    state.mode = answer.mode;
  } catch {
  }
  render();
}

async function closeBrowser(): Promise<void> {
  if (!state.account || state.closed) return;
  state.pending = true;
  render();
  try {
    const answer = await call("browserViewDone", { account: state.account, close: true });
    if (answer.isError || answer.structuredContent?.closed !== true) toast("The browser did not close. Try again.");
    else {
      state.closed = true;
      state.torn = true;
      stopVoxl();
      stopCast();
    }
  } catch {
    toast(state.noCalls ? "This chat can't close the browser from the card. Ask Claude to close it." : "The browser did not close. Try again.");
  } finally {
    state.pending = false;
    render();
  }
}

async function tellSignedIn(): Promise<void> {
  state.finished = true;
  const text = `I signed in to ${state.account} in its browser, and the browser saved the session and closed. Finish it with sessionsSignIn { account: "${state.account}", done: true }, which checks the account.`;
  await app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => undefined);
  const sent = await app.sendMessage({ role: "user", content: [{ type: "text", text }] }).catch(() => ({ isError: true }));
  if (sent.isError) toast("You are signed in, but the chat did not take the message. Tell the agent you are done.");
  if (state.mode !== "inline") await setMode("inline");
  render();
}

async function done(): Promise<void> {
  if (!state.account) return;
  state.pending = true;
  render();
  try {
    let finished: boolean;
    if (relayFor(state.view)) {
      await refreshState();
      finished = state.view?.needsHuman === false && state.view.phase !== "busy";
    } else {
      const answer = await call("browserViewDone", { account: state.account });
      adopt((answer.structuredContent?.view as View | undefined) ?? null);
      finished = answer.structuredContent?.done === true;
    }
    const view = state.view;
    const text = finished
      ? `I finished in ${state.account}'s browser: the page no longer asks for sign-in${view?.address ? ` (now on ${view.address})` : ""}. Check it with browserView and carry on.`
      : `I'm done in ${state.account}'s browser, but the page still shows ${view?.pageState ?? view?.phase ?? "an unknown state"}. Check it with browserView before carrying on.`;
    await app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => undefined);
    const sent = await app.sendMessage({ role: "user", content: [{ type: "text", text }] });
    state.finished = !sent.isError && finished;
    if (sent.isError) toast("The host did not take the message. Tell the agent you are done.");
    if (state.mode !== "inline") await setMode("inline");
  } catch {
    toast("The host did not take the message. Tell the agent you are done.");
  } finally {
    state.pending = false;
    render();
  }
}

type OpenAiGlobals = { theme?: unknown; displayMode?: unknown };
function openAi(): OpenAiGlobals | undefined {
  return (window as unknown as { openai?: OpenAiGlobals }).openai;
}

function themeOf(value: unknown): "light" | "dark" | null {
  return value === "light" || value === "dark" ? value : null;
}

function hostChanged(context: McpUiHostContext): void {
  const theme = themeOf(context.theme) ?? themeOf(openAi()?.theme);
  if (theme) applyDocumentTheme(theme);
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context.displayMode) state.mode = context.displayMode;
  render();
}

window.addEventListener("openai:set_globals", () => {
  const theme = themeOf(openAi()?.theme);
  if (theme) applyDocumentTheme(theme);
});
const openAiTheme = themeOf(openAi()?.theme);
if (openAiTheme) applyDocumentTheme(openAiTheme);

if (typeof IntersectionObserver === "function") {
  new IntersectionObserver((entries) => {
    const visible = entries.some((entry) => entry.isIntersecting);
    if (visible === state.visible) return;
    state.visible = visible;
    if (!visible) {
      pause();
      setStage("Paused while this card is scrolled out of view");
      return;
    }
    void loop();
  }).observe(document.body);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopCast();
    state.castTried = false;
    return;
  }
  void loop();
});

app.ontoolinput = (params) => {
  const account = (params.arguments as { account?: unknown } | undefined)?.account;
  setStage(typeof account === "string" ? `Claude asked log to show ${account}'s browser; waiting for log's answer` : "Claude started the call; waiting for log's answer");
  if (typeof account === "string") {
    state.account = account;
    claimFor(account);
  }
  render();
};
function withStructured(answer: ToolAnswer): ToolAnswer {
  if (answer.structuredContent) return answer;
  const text = (answer as { content?: { type?: string; text?: string }[] }).content?.find((item) => item.type === "text")?.text;
  if (!text) return answer;
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" ? { ...answer, structuredContent: parsed as Record<string, unknown> } : answer;
  } catch {
    return answer;
  }
}

app.ontoolresult = (result) => {
  const answer = withStructured(result as ToolAnswer);
  const given = (answer.structuredContent?.view ?? answer.structuredContent?.json) as View | undefined;
  const view = given && typeof given.phase === "string" ? given : null;
  const relay = relayOf(answer.structuredContent?.relay);
  if (relay) state.relay = relay;
  setStage(relay ? `Got log's answer; next, the stream at ${relay.origin}` : view ? "Got log's answer, but it has no stream address; asking log through Claude instead" : "Got log's answer, but it has no browser in it");
  const account = (answer.structuredContent?.json as { signIn?: { account?: unknown } } | undefined)?.signIn?.account;
  if (!view && relay && typeof account === "string" && !state.account) {
    state.account = account;
    claimFor(account);
  }
  if (view) {
    state.account = view.account;
    claimFor(view.account);
    adopt(view);
  }
  render();
  void loop();
};
app.onhostcontextchanged = (context) => {
  hostChanged(context as McpUiHostContext);
  bigger.settle();
};
app.onteardown = async () => {
  state.torn = true;
  state.claim?.close();
  state.claim = null;
  stopVoxl();
  stopCast();
  state.account = null;
  return {};
};

render();
await app.connect();
const initial = app.getHostContext();
if (initial) hostChanged(initial);
