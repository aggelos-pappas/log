export type FrameIcon = "screen" | "back" | "reload" | "lock" | "close" | "expand" | "shrink" | "pip" | "pointer" | "check" | "user" | "save" | "spinner" | "open";

export const FRAME_PHASES = ["browserMissing", "viewerUnavailable", "signInRequired", "needsAttention", "busy", "ready", "verified", "needsResolution", "operationUncertain", "providerSetupRequired", "profileRequired"] as const;
export type FramePhase = (typeof FRAME_PHASES)[number];

export const PHASE_LABELS: Record<FramePhase, string> = {
  browserMissing: "Browser is not running",
  viewerUnavailable: "Browser view unavailable",
  signInRequired: "Sign-in required",
  needsAttention: "Your attention is required",
  busy: "Browser is working…",
  ready: "Browser connected",
  verified: "Session verified",
  needsResolution: "Check needs resolving",
  operationUncertain: "Browser operation not confirmed",
  providerSetupRequired: "Browser setup required",
  profileRequired: "Browser profile required",
};

export const PHASE_NOTES: Record<FramePhase, string> = {
  browserMissing: "No browser is open for this account. Open it, and it shows here.",
  viewerUnavailable: "The browser is open, but its view could not be reached. Nothing was sent to the page.",
  signInRequired: "Click a field in the page and type. Your clicks and keys go straight to this account's browser and are recorded.",
  needsAttention: "This page needs a person. Input stays off and the run is stopped.",
  busy: "The browser is running a step. It shows here in a moment.",
  ready: "The page no longer asks for sign-in.",
  verified: "The session was confirmed from the page. Save it to finish.",
  needsResolution: "Resolve the recorded check, then verify the session.",
  operationUncertain: "The runtime has not confirmed the last operation.",
  providerSetupRequired: "Configure AdsPower in Extensions.",
  profileRequired: "Link this account to its own AdsPower profile.",
};

export const ERROR_TITLES: Record<string, string> = {
  browserStateChanged: "The page changed first, so nothing was sent",
  browserInputStopped: "The page no longer allows that",
  browserBusy: "The browser is running another step",
  browserGenerationChanged: "The account browser was restarted",
  browserViewerUnavailable: "The browser view could not be reached",
  browserInputInvalid: "That input was rejected",
  browserInputFailed: "That input failed in the browser",
  browserMissing: "No browser is open for this account",
  browserCheckUnresolved: "The check is not resolved yet",
  browserOperationRefused: "log refused that browser step",
  accountDeactivated: "Browser check stopped",
  accountCheckStopped: "Browser check stopped",
};

export const CONNECTING = "Connecting to browser…";
export const ADDRESS_WAITING = "Waiting for page…";
export const ADDRESS_NONE = "This page has no web address";
export const TAKE_CONTROL = "Click to take control";
export const DRIVE_LABEL = "Click and type here; it goes to the account's browser";
export const MOVED_TITLE = "Live view moved to the latest message";
export const MOVED_NOTE = "A newer view of this account's browser is open, so this one stopped to keep the newer one fast.";
export const SHOW_HERE = "Show it here";

export const CAPTCHA_LABEL = "Answer the check in the page, then carry on signing in";
export const SIGNED_IN_LABEL = "Signed in";

export function signInStatus(view: { signIn?: string | null; pageState?: string | null; generation: string | null } | null, signedIn: boolean): { label: string; note: string } | null {
  if (signedIn) return { label: SIGNED_IN_LABEL, note: view?.generation ? "The browser is saving its session and closing." : "The browser has closed. log checks the account next." };
  if (view?.signIn === "open" && view.pageState === "captchaShown") return { label: CAPTCHA_LABEL, note: "Your clicks and keys go straight to this account's browser." };
  return null;
}

export const STOPPED_PREFIX = "The live view stopped: ";

export function errorLabel(code: string): string {
  return ERROR_TITLES[code] ?? `${STOPPED_PREFIX}${code}`;
}

export function pullFailure(code: string): { refresh: boolean; error: string | null } {
  return { refresh: true, error: code === "browserGenerationChanged" || code === "browserMissing" ? null : code };
}

export const RELAY_GIVE_UP = 6;
export const TRY_AGAIN = "Try again";

export function stillOpening(reason: string | null): boolean {
  return Boolean(reason && /browserStreamUnavailable|browserBusy/.test(reason));
}

export interface RelayRetry {
  attempt: number;
  reason: string;
  origin: string;
}

export function relayRetryText(retry: RelayRetry): { label: string; note: string; failed: boolean } {
  if (stillOpening(retry.reason)) return { failed: false, label: "The browser is still opening", note: "The picture starts as soon as its first page has loaded." };
  if (retry.attempt >= RELAY_GIVE_UP) return { failed: true, label: "This chat can't reach log on this computer", note: `The card tried ${retry.origin} ${retry.attempt} times and each try failed (${retry.reason}). The relay may be down, or this chat may not let the card call this computer. Press Try again, or ask Claude to open the browser outside the chat.` };
  return { failed: false, label: `Can't reach log on this computer, trying again (try ${retry.attempt} of ${RELAY_GIVE_UP})`, note: `${retry.origin} answered: ${retry.reason}` };
}

export function viewStatus(view: { phase: string | null; generation: string | null } | null, live: boolean, error: string | null, retry: RelayRetry | null = null): { connecting: boolean; failed: boolean; label: string | null; note: string | null } {
  if (error && !live) return { connecting: false, failed: true, label: errorLabel(error), note: null };
  if (retry && !live) {
    const text = relayRetryText(retry);
    return { connecting: !text.failed, failed: text.failed, label: text.label, note: text.note };
  }
  const connecting = !view || (Boolean(view.generation) && !live && view.phase !== "browserMissing" && view.phase !== "viewerUnavailable");
  return { connecting, failed: false, label: null, note: null };
}

export function phaseLabel(phase: FramePhase, canInteract: boolean): string {
  return canInteract && phase !== "signInRequired" && phase !== "busy" ? DRIVE_LABEL : PHASE_LABELS[phase];
}

export function addressText(view: { address: string | null; generation: string | null } | null, live: boolean): string {
  if (view?.address) return view.address;
  return live || view?.generation ? ADDRESS_NONE : ADDRESS_WAITING;
}

export interface FrameAction {
  id: string;
  label: string;
  icon?: FrameIcon;
  primary?: boolean;
  disabled?: boolean;
  busy?: boolean;
}

export interface CardActionState {
  hasView: boolean;
  running: boolean;
  ownerDriven: boolean;
  closed: boolean;
  finished: boolean;
  pending: boolean;
}

export function cardActions(state: CardActionState): FrameAction[] {
  if (!state.running && !state.closed) return [];
  if (state.ownerDriven || state.closed) return [{ id: "close", label: state.closed ? "Browser closed" : "Close browser", icon: "check", primary: true, disabled: state.pending || state.closed }];
  return [{ id: "done", label: state.finished ? "Agent told" : "Done, carry on", icon: "check", primary: true, disabled: !state.hasView || state.pending || state.finished }];
}

const RAW_STATES = new Set(["unknown", "null", "undefined", "none"]);

export interface FrameInput {
  platform: string | null;
  account: string | null;
  pageState?: string | null;
  browser: { name: string; label: string; logo: string | null } | null;
  phase: FramePhase | null;
  live: boolean;
  connecting: boolean;
  failed?: boolean;
  label?: string | null;
  note?: string | null;
  address: string | null;
  generation: string | null;
  canNavigate: boolean;
  canGoBack: boolean;
  navigating?: boolean;
  canInteract: boolean;
  hasControl: boolean;
  actions: FrameAction[];
  coverActions?: FrameAction[];
  streamUrl?: string | null;
  mode?: string;
}

export interface FrameModel {
  title: string;
  accountLine: string;
  badge: { label: string; logo: string | null; name: string } | null;
  pill: { tone: "live" | "stop" | "idle"; text: string };
  address: string;
  secure: boolean;
  nav: { back: boolean; reload: boolean; spinning: boolean };
  cover: { hidden: boolean; spin: boolean; shade: boolean; title: string; note: string };
  take: boolean;
  bubble: string | null;
  status: { tone: "busy" | "ok" | "stop" | "idle"; text: string };
  actions: FrameAction[];
  coverActions: FrameAction[];
  input: boolean;
  live: boolean;
  streamUrl: string | null;
  mode: string;
}

export function frameModel(input: FrameInput): FrameModel {
  const phase = input.phase;
  const stopped = phase === "needsAttention";
  const busy = input.connecting || phase === "busy";
  const driving = input.canInteract && phase !== null && phase !== "signInRequired" && phase !== "busy";
  const label = input.label ?? (input.connecting ? CONNECTING : phase ? phaseLabel(phase, input.canInteract) : CONNECTING);
  const note = input.note ?? (phase ? PHASE_NOTES[phase] : "");
  const showCover = !input.live || busy || Boolean(input.failed);
  return {
    title: input.platform ?? "Live browser",
    accountLine: input.account ? `${input.account}${input.pageState && !RAW_STATES.has(input.pageState) ? ` · ${input.pageState}` : ""}` : "",
    badge: input.browser ? { label: input.browser.label, logo: input.browser.logo, name: input.browser.name } : null,
    pill: stopped ? { tone: "stop", text: "Stopped" } : input.live && !input.failed ? { tone: "live", text: "Live browser" } : { tone: "idle", text: busy ? "Connecting" : "Not connected" },
    address: addressText({ address: input.address, generation: input.generation }, input.live),
    secure: Boolean(input.address?.startsWith("https://")),
    nav: { back: input.canNavigate && input.canGoBack, reload: input.canNavigate, spinning: Boolean(input.navigating) },
    cover: { hidden: !showCover, spin: busy, shade: input.live, title: label, note: busy ? (input.note ?? "") : note },
    take: input.live && input.canInteract && !input.hasControl && !busy,
    bubble: input.live && !showCover && phase && phase !== "signInRequired" && !driving ? note || null : null,
    status: { tone: busy ? "busy" : input.failed || stopped ? "stop" : phase === "verified" || phase === "ready" ? "ok" : "idle", text: label },
    actions: input.actions,
    coverActions: input.coverActions ?? [],
    input: input.live && input.canInteract,
    live: input.live,
    streamUrl: input.streamUrl ?? null,
    mode: input.mode ?? "inline",
  };
}

