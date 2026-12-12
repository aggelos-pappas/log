import { App as HostApp, applyDocumentTheme, applyHostStyleVariables } from "@modelcontextprotocol/ext-apps";
import type { McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { HARNESS_KIT_COLOURS, LOG_LOOK_ID, HARNESS_LOOKS, LOG_MAP_ASK_MESSAGE, LOG_MAP_DATA_ID, LOG_MAP_KIT_PARTS, LOG_MAP_READY_MESSAGE, LOG_MAP_READY_MS, LOG_MAP_REFRESH_MS, LOG_MAP_SEARCH_MESSAGE, LOG_MAP_TEXT_CHARS, LOG_MAP_TEXT_MESSAGE, LOG_MAP_TOOL } from "../types.ts";
import type { HarnessLook } from "../types.ts";
import { resetMapHoverOnViewChange } from "./hoverReset.ts";
import { FIND_DRIVER } from "../helpers/findDriver.ts";

interface MapView {
  url: string;
  rev: string;
  ask: Record<string, unknown>;
  still: boolean;
  search?: string;
  data?: Record<string, unknown>;
  dataGz?: string;
  look?: string;
}

interface KitBundle {
  css: string;
  modules: string;
  kit: string;
}

interface ToolAnswer {
  _meta?: Record<string, unknown>;
}

const VIEW_KEY = "log/view";
const EMPTY_WORDS = "The map can't be drawn on this computer yet. Its regions are in the chat as text.";
const CARD_SIZE_MESSAGE = "logCardsSize";

const root = document.getElementById("root") as HTMLElement;
const LEDGER_ON = (globalThis as { __logLedger?: unknown }).__logLedger === 1;
const LEDGER = new Map<string, string>();
const ledger = document.createElement("div");
ledger.id = "logMapLedger";
ledger.style.cssText = "position:fixed;left:0;bottom:0;z-index:2147483647;background:#2A8CFF;color:#fff;font:10px/1.45 ui-monospace,SFMono-Regular,monospace;padding:6px 8px;white-space:pre-wrap;word-break:break-all;max-width:48ch;pointer-events:none";
const drawLedger = (): void => {
  if (!LEDGER_ON) return;
  ledger.textContent = [...LEDGER.entries()].map(([key, value]) => `${key}: ${value}`).join("\n");
};
const note = (key: string, value: string): void => {
  if (!LEDGER_ON) return;
  LEDGER.set(key, value);
  drawLedger();
};
if (LEDGER_ON) document.body.appendChild(ledger);
window.addEventListener("error", (event) => note("error", String(event.message).slice(0, 180)));
const readProcess = async (): Promise<void> => {
  try {
    const answer = await app.callServerTool({ name: "consoleStart", arguments: { json: true } });
    const read = (answer.structuredContent as { json?: { database?: { path?: string; found?: boolean }; mcp?: { running?: boolean; pid?: number | null; processes?: { pid: number; role: string }[]; reloads?: number | null; lastReloadAt?: string | null; waitingOn?: string | null; lastError?: string | null } } } | undefined)?.json;
    const database = read?.database;
    note("db", database ? `${database.found ? "found" : "missing"} ${database.path ?? ""}` : "unknown");
    const state = read?.mcp;
    note("mcp", state?.running ? `running pid ${state.pid ?? "?"}` : "not running");
    note("processes", state?.processes?.length ? state.processes.map((each) => `${each.role} ${each.pid}`).join(", ") : "none");
    note("reloads", String(state?.reloads ?? "none"));
    note("lastReload", String(state?.lastReloadAt ?? "none"));
    note("waitingOn", String(state?.waitingOn ?? "none"));
    note("lastError", String(state?.lastError ?? "none"));
  } catch (error) {
    note("mcp", `ERROR ${String(error).slice(0, 160)}`);
  }
};
const app = new HostApp({ name: "log Map", version: "1.0.0" }, {}, { autoResize: false });
let shown: MapView | null = null;
let resolvedData: Record<string, unknown> | null = null;
let ready = false;
let theme: "light" | "dark" = "light";
let kitBundlePromise: Promise<KitBundle | null> | null = null;
let modulesLoaded = false;
let mountSeq = 0;
let inlineMounted = false;
let textObserver: MutationObserver | null = null;
let sizeObserver: ResizeObserver | null = null;
let cardMutationObserver: MutationObserver | null = null;
let findScriptEl: HTMLScriptElement | null = null;

const framed = (view: MapView): string => `${view.url}&theme=${theme}`;
const originOf = (url: string): string => {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
};
const partOf = (id: string): string => document.getElementById(id)?.textContent ?? "";
const hasEmbeddedKit = (): boolean => Boolean(partOf(LOG_MAP_KIT_PARTS.gz) || partOf(LOG_MAP_KIT_PARTS.kit));
const hasData = (view: MapView): boolean => Boolean(view.data || view.dataGz);
const inlineCapable = (view: MapView): boolean => Boolean(view.search && hasData(view) && hasEmbeddedKit());

async function gunzipText(base64: string): Promise<string> {
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

function withPictures(data: Record<string, unknown>): Record<string, unknown> {
  const pictures = data.pictures;
  if (!Array.isArray(pictures)) return data;
  const { pictures: _kept, ...rest } = data;
  const put = (value: unknown): unknown => {
    if (typeof value === "string") {
      const found = /^@picture:(\d+)$/.exec(value);
      return found ? (pictures[Number(found[1])] ?? "") : value;
    }
    if (Array.isArray(value)) return value.map(put);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, put(inner)]));
    return value;
  };
  return put(rest) as Record<string, unknown>;
}

async function gunzipJson<T>(base64: string): Promise<T> {
  return JSON.parse(await gunzipText(base64)) as T;
}

function loadKitBundle(): Promise<KitBundle | null> {
  if (kitBundlePromise) return kitBundlePromise;
  const gz = partOf(LOG_MAP_KIT_PARTS.gz);
  if (gz) {
    kitBundlePromise = gunzipJson<KitBundle>(gz).catch((error) => {
      note("kitGzError", String(error).slice(0, 180));
      kitBundlePromise = null;
      return null;
    });
    return kitBundlePromise;
  }
  const kit = partOf(LOG_MAP_KIT_PARTS.kit);
  if (kit) {
    kitBundlePromise = Promise.resolve({ css: partOf(LOG_MAP_KIT_PARTS.css), modules: partOf(LOG_MAP_KIT_PARTS.modules), kit });
    return kitBundlePromise;
  }
  return Promise.resolve(null);
}

let hostColours: Record<string, string | undefined> = {};
let lookKey = "";

function harnessName(): string {
  const name = app.getHostVersion()?.name ?? "";
  return !name || /claude/i.test(name) ? "claudeCode" : name;
}

function lookNow(): HarnessLook | null {
  const known = HARNESS_LOOKS[harnessName()]?.[theme] ?? null;
  const primary = hostColours["--color-background-primary"];
  if (!primary) return known;
  const secondary = hostColours["--color-background-secondary"] ?? known?.card ?? primary;
  const tertiary = hostColours["--color-background-tertiary"] ?? known?.plate ?? primary;
  return { canvas: primary, card: secondary, plate: tertiary, code: tertiary, page: secondary };
}

function lookCss(look: HarnessLook | null): string {
  if (!look) return "";
  const pairs = (Object.keys(HARNESS_KIT_COLOURS) as (keyof HarnessLook)[]).flatMap((role) => HARNESS_KIT_COLOURS[role].map((name) => `${name}:${look[role]}!important`));
  return `html[data-kit-theme="${theme}"],html[data-kit-theme="${theme}"] *{${pairs.join(";")}}`;
}

const CARD_INK = { light: { face: "#f1f1f1", ink: "#1a1a1a", muted: "#545454" }, dark: { face: "#232323", ink: "#f2f2f2", muted: "#b8b8b8" } } as const;
const CARDS_FIT = "#kit.frameHost{height:auto!important;width:auto!important}.logCardsView{position:static!important;overflow:visible!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:flex-start!important;padding:24px 46px 66px!important;margin:0 auto!important;gap:18px!important}.logCardsTitle{display:none!important}html,body{height:auto!important;overflow:visible!important}";

function cardSurfaceCss(): string {
  const { face, ink, muted } = CARD_INK[theme];
  return `html.kitFrame,html.kitFrame body,html,body{background:transparent!important;color-scheme:only ${theme}!important;scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}.logCardsView{inline-size:max-content}.logCardsView .logCard [data-card-kit][data-tone="face"]{background:${face}!important;color:${ink}!important;--color-content-primary:${ink}!important;--color-content-secondary:${muted}!important;--background-card-face:${face}!important}.logCardsView .logCard [data-card-kit="heading"],.logCardsView .logCard [data-card-kit="heading"]>*{color:${ink}!important}.logCardsView .logCard [data-card-kit="heading"]>[data-wraps]{color:${muted}!important}`;
}

function updateInlineThemeStyle(still: boolean): void {
  const look = lookNow();
  const canvas = look?.canvas ?? (theme === "dark" ? "#0f0f0f" : "#ffffff");
  document.documentElement.setAttribute("data-kit-theme", theme);
  let el = document.getElementById("logKitThemeEl") as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = "logKitThemeEl";
    document.head.appendChild(el);
  }
  el.textContent = `${still ? CARDS_FIT : ""}${lookCss(look)}${still ? cardSurfaceCss() : `html,body{background:${canvas}!important}`}`;
  try {
    localStorage.setItem("kitTheme", theme);
  } catch {}
  window.postMessage({ kitTheme: theme }, "*");
}

function themed(context: McpUiHostContext | undefined): void {
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables);
  const next = context?.theme === "dark" ? "dark" : context?.theme === "light" ? "light" : theme;
  applyDocumentTheme(next);
  hostColours = (context?.styles?.variables ?? hostColours) as Record<string, string | undefined>;
  theme = next;
  const look = lookNow();
  const key = `${next}|${JSON.stringify(look)}`;
  if (key === lookKey) return;
  lookKey = key;
  document.documentElement.style.setProperty("--logCanvas", look?.canvas ?? "");
  if (!shown) return;
  if (inlineMounted) {
    updateInlineThemeStyle(shown.still);
    return;
  }
  const frame = root.querySelector("iframe");
  if (frame) frame.src = framed(shown);
}

function viewOf(answer: ToolAnswer | null | undefined): MapView | null {
  const view = answer?._meta?.[VIEW_KEY] as Partial<MapView> | undefined;
  if (!view || typeof view.url !== "string" || typeof view.rev !== "string") return null;
  return {
    url: view.url,
    rev: view.rev,
    ask: view.ask && typeof view.ask === "object" ? view.ask : {},
    still: view.still === true,
    ...(typeof view.search === "string" ? { search: view.search } : {}),
    ...(view.data && typeof view.data === "object" ? { data: view.data } : {}),
    ...(typeof view.dataGz === "string" && view.dataGz ? { dataGz: view.dataGz } : {}),
    ...(typeof view.look === "string" && view.look ? { look: view.look } : {}),
  };
}

function applyLook(look: string | undefined): void {
  if (!look) return;
  let el = document.getElementById(LOG_LOOK_ID);
  if (!el) {
    el = document.createElement("style");
    el.id = LOG_LOOK_ID;
    document.head.append(el);
  }
  if (el.textContent !== look) el.textContent = look;
}

function openCheckedLink(link: string): void {
  const data = resolvedData ?? shown?.data;
  const thread = data?.thread as { links?: Record<string, { href: string }[]> } | undefined;
  const map = data?.map as { items?: { richTurns?: Record<number, { links?: { href: string }[] }> }[] } | undefined;
  const inThread = Object.values(thread?.links ?? {}).some((links) => links.some((each) => each.href === link));
  const inMap = map?.items?.some((item) => Object.values(item.richTurns ?? {}).some((turn) => turn.links?.some((each) => each.href === link)));
  if ((inThread || inMap) && /^https?:\/\//.test(link)) {
    void app.openLink({ url: link }).catch(() => {});
  }
}

interface ActionCard {
  head?: { title?: string; subtitle?: string[] };
  item?: { title?: string; person?: string; platform?: string };
  parts?: { kind?: string; text?: string; markdown?: string; facts?: { label?: string; value?: string }[]; name?: string }[];
  buttons?: { label?: string; ask?: string }[];
}

function cardsInView(): ActionCard[] {
  const data = resolvedData ?? shown?.data;
  const fromCards = ((data?.cards as { cards?: ActionCard[] } | undefined)?.cards ?? []);
  const fromMap = ((data?.map as { items?: { logCard?: ActionCard }[] } | undefined)?.items ?? []).flatMap((item) => (item.logCard ? [item.logCard] : []));
  return [...fromCards, ...fromMap];
}

function cardContext(card: ActionCard | undefined, ask: string): string {
  if (!card) return `The owner pressed "${ask}" on a card in the log Map.`;
  const title = card.head?.title ?? card.item?.title ?? card.item?.person ?? "a card";
  const lines = [`The owner pressed "${ask}" on the log Map card "${title}"${card.head?.subtitle?.length ? ` (${card.head.subtitle.join(" · ")})` : ""}.`];
  for (const part of card.parts ?? []) {
    if (part.facts?.length) lines.push(...part.facts.map((fact) => `${fact.label ?? "fact"}: ${fact.value ?? ""}`));
    const words = part.text ?? part.markdown;
    if (words) lines.push(`${part.name ? `${part.name}: ` : ""}${words}`);
  }
  return lines.join("\n");
}

async function sendCardAction(ask: string): Promise<void> {
  const card = cardsInView().find((each) => each.buttons?.some((button) => (button.ask ?? button.label) === ask));
  const context = cardContext(card, ask);
  try {
    await app.updateModelContext({ content: [{ type: "text", text: context }] }).catch(() => undefined);
    await app.sendMessage({ role: "user", content: [{ type: "text", text: ask }] });
  } catch {
    runAskFind(ask);
  }
}

function runAskFind(text: string): void {
  const find = text.trim();
  if (!find) return;
  void app.callServerTool({ name: LOG_MAP_TOOL, arguments: { find } })
    .then((result) => {
      const view = viewOf(result as ToolAnswer);
      if (!view) return;
      void show(view);
      if (shown) shown.ask = { find };
    })
    .catch(() => {});
}

function initInlineGlobals(): void {
  const g = globalThis as Record<string, unknown>;
  if (g.__logInlineInit) return;
  g.__logInlineInit = true;
  try {
    g.Worker = undefined;
  } catch {
    try {
      Object.defineProperty(g, "Worker", { configurable: true, writable: true, value: undefined });
    } catch {}
  }
  try {
    void window.localStorage.length;
  } catch {
    const store = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => void store.set(k, String(v)),
        removeItem: (k: string) => void store.delete(k),
        clear: () => void store.clear(),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  }
  const fn = () => Promise.resolve(undefined);
  const make = (): unknown => new Proxy(fn, { get: (_t, k) => (k === "then" ? undefined : k === Symbol.toPrimitive ? () => "" : make()), apply: () => Promise.resolve(undefined) });
  (window as unknown as Record<string, unknown>).api = make();
  (window as unknown as Record<string, unknown>).electron = make();
  g.__kitAsset = () => "data:,";
  g.__kitOrigin = "https://kit.invalid";
  g.__kitReady = new Promise<void>((done) => {
    g.__kitRegistered = done;
  });
  g.__kitImport = async (url: string) => {
    await (g.__kitReady as Promise<void>);
    const name = String(url).split("/").pop()?.split("?")[0] ?? "";
    const found = (g.__kitModules as Record<string, unknown> | undefined)?.[name];
    if (found) return found;
    throw new Error(`notInKit ${name}`);
  };
  g.__logOpenLink = (url: string) => {
    if (typeof url === "string") openCheckedLink(url);
  };
  g.__logAsk = (text: string) => {
    if (typeof text === "string") runAskFind(text);
  };
  g.__logAction = (text: string) => {
    if (typeof text === "string") void sendCardAction(text);
  };
  const realFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    return realFocus.call(this, options);
  };
}

function attachInlineObservers(kitEl: HTMLElement, still: boolean): void {
  textObserver?.disconnect();
  sizeObserver?.disconnect();
  cardMutationObserver?.disconnect();
  let textTimer = 0;
  textObserver = new MutationObserver(() => {
    window.clearTimeout(textTimer);
    textTimer = window.setTimeout(() => {
      const copy = document.querySelector(".logKitText") ?? document.body.appendChild(Object.assign(document.createElement("div"), { className: "logKitText" }));
      copy.textContent = (kitEl.innerText || "").replace(/\s+/g, " ").trim().slice(0, LOG_MAP_TEXT_CHARS);
    }, 300);
  });
  textObserver.observe(kitEl, { subtree: true, childList: true, characterData: true });
  resetMapHoverOnViewChange(document);
  if (still) {
    let sizeKey = "";
    let watched: Element | null = null;
    const reportSize = () => {
      const list = kitEl.querySelector(".logCardsView");
      if (!list || !list.querySelector(".logCard")) return;
      if (watched !== list) {
        sizeObserver?.disconnect();
        sizeObserver = new ResizeObserver(reportSize);
        sizeObserver.observe(list);
        watched = list;
      }
      const box = list.getBoundingClientRect();
      const width = Math.min(1100, Math.ceil(Math.max(box.right, box.width)));
      const height = Math.min(2000, Math.ceil(Math.max(box.bottom, box.height)));
      const key = `${width}:${height}`;
      if (width && height && key !== sizeKey) {
        sizeKey = key;
        void app.sendSizeChanged({ width, height }).catch(() => {});
      }
    };
    cardMutationObserver = new MutationObserver(reportSize);
    cardMutationObserver.observe(kitEl, { childList: true, subtree: true });
  }
}

async function showInline(view: MapView): Promise<boolean> {
  applyLook(view.look);
  const status = document.createElement("p");
  status.className = "logStatus";
  status.textContent = view.still ? "Loading the cards…" : "Loading the map…";
  if (!inlineMounted) root.replaceChildren(status);
  const [bundle, data] = await Promise.all([
    loadKitBundle(),
    view.data ? Promise.resolve(view.data) : view.dataGz ? gunzipJson<Record<string, unknown>>(view.dataGz).then(withPictures).catch(() => null) : Promise.resolve(null),
  ]);
  if (!bundle || !data) return false;
  resolvedData = data;
  initInlineGlobals();
  if (!document.getElementById("logKitCssEl")) {
    const cssEl = document.createElement("style");
    cssEl.id = "logKitCssEl";
    cssEl.textContent = bundle.css.replace(/url\([^)]*kit-[^)]*\)/g, "none");
    document.head.appendChild(cssEl);
  }
  const isThread = new URLSearchParams(view.search).get("log") === "thread";
  document.documentElement.classList.add("logKitMounted");
  document.documentElement.classList.toggle("logCardsInline", view.still);
  document.documentElement.classList.toggle("logThreadInline", !view.still && isThread);
  document.documentElement.classList.toggle("logMapInline", !view.still && !isThread);
  updateInlineThemeStyle(view.still);
  const g = globalThis as Record<string, unknown>;
  g.__kitSearch = `${view.search}&theme=${theme}`;
  g.__logData = data;
  if (!modulesLoaded) {
    modulesLoaded = true;
    const modScript = document.createElement("script");
    modScript.type = "module";
    modScript.textContent = bundle.modules;
    document.body.appendChild(modScript);
  }
  await (g.__kitReady as Promise<void>);
  const oldKit = document.getElementById("kit");
  const nextKit = document.createElement("div");
  nextKit.id = "kit";
  if (oldKit) oldKit.replaceWith(nextKit);
  else document.body.appendChild(nextKit);
  attachInlineObservers(nextKit, view.still);
  const kitScript = document.createElement("script");
  kitScript.type = "module";
  kitScript.textContent = `${bundle.kit}\n;void ${++mountSeq};`;
  document.body.appendChild(kitScript);
  findScriptEl?.remove();
  findScriptEl = document.createElement("script");
  findScriptEl.textContent = `(function(){${FIND_DRIVER}})();`;
  document.body.appendChild(findScriptEl);
  inlineMounted = true;
  ready = true;
  return true;
}

async function show(view: MapView | null): Promise<void> {
  if (!view) {
    if (shown) return;
    const words = document.createElement("p");
    words.textContent = EMPTY_WORDS;
    root.replaceChildren(words);
    return;
  }
  if (shown?.rev === view.rev) return;
  shown = view;
  if (inlineCapable(view)) {
    const ok = await showInline(view);
    if (ok) return;
  }
  ready = false;
  const status = document.createElement("p");
  status.className = "logStatus";
  status.textContent = view.still ? "Loading the cards…" : "Loading the map…";
  const frame = document.createElement("iframe");
  frame.title = view.still ? "Cards" : "log Map";
  frame.src = framed(view);
  root.replaceChildren(status, frame);
  setTimeout(() => {
    if (!ready && status.isConnected) status.textContent = `This app didn't open log's page at ${originOf(view.url) || "its page"}, so nothing can show here. log is running and holds the ${view.still ? "cards" : "map"}; the host is blocking the page.`;
  }, LOG_MAP_READY_MS);
}

async function refresh(): Promise<void> {
  if (shown?.still) return;
  try {
    await show(viewOf((await app.callServerTool({ name: LOG_MAP_TOOL, arguments: shown?.ask ?? {} })) as ToolAnswer));
  } catch {}
}

function asked(event: MessageEvent): void {
  const frame = root.querySelector("iframe");
  if (!frame || !shown || event.source !== frame.contentWindow || (event.origin !== originOf(shown.url) && event.origin !== "null")) return;
  const kitError = (event.data as Record<string, unknown> | null)?.logKitError as { kind?: string; msg?: string; at?: string } | undefined;
  if (kitError) {
    note("kitError", `${kitError.kind ?? "error"} ${kitError.at ?? ""}: ${kitError.msg ?? ""}`.slice(0, 300));
    return;
  }
  const findState = (event.data as Record<string, unknown> | null)?.logKitFind as { want?: string; box?: string | null; opened?: boolean; at?: string } | undefined;
  if (findState) {
    note("find", `want=${findState.want ?? ""} box=${findState.box ?? "none"} opened=${findState.opened ? 1 : 0} ${findState.at ?? ""}`);
    return;
  }
  const link = (event.data as Record<string, unknown> | null)?.logOpenLink;
  if (typeof link === "string") {
    openCheckedLink(link);
    return;
  }
  const size = (event.data as Record<string, unknown> | null)?.[CARD_SIZE_MESSAGE] as { width?: number; height?: number } | undefined;
  if (shown.still && size && typeof size.width === "number" && typeof size.height === "number" && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0) {
    const width = Math.min(1100, Math.ceil(size.width));
    const height = Math.min(2000, Math.ceil(size.height));
    frame.style.inlineSize = `${width}px`;
    frame.style.blockSize = `${height}px`;
    void app.sendSizeChanged({ width, height }).catch(() => {});
    return;
  }
  const drawnText = (event.data as Record<string, unknown> | null)?.[LOG_MAP_TEXT_MESSAGE];
  if (typeof drawnText === "string") {
    const copy = root.querySelector(".logKitText") ?? root.appendChild(Object.assign(document.createElement("div"), { className: "logKitText" }));
    copy.textContent = drawnText;
    return;
  }
  if ((event.data as Record<string, unknown> | null)?.[LOG_MAP_READY_MESSAGE] === true) {
    ready = true;
    root.querySelector(".logStatus")?.remove();
    return;
  }
  const text = (event.data as Record<string, unknown> | null)?.[LOG_MAP_ASK_MESSAGE];
  if (typeof text === "string" && text.trim()) runAskFind(text);
}

window.addEventListener("message", asked);

app.ontoolresult = (result) => {
  void show(viewOf(result as ToolAnswer));
};
app.onhostcontextchanged = (context) => themed(context as McpUiHostContext);
app.onteardown = async () => ({});

const baked = document.getElementById(LOG_MAP_DATA_ID)?.textContent;
if (baked) {
  void show(viewOf({ _meta: { [VIEW_KEY]: JSON.parse(baked) } }));
} else {
  await app.connect();
  themed(app.getHostContext());
  void readProcess();
  setInterval(() => void readProcess(), 15_000);
  new ResizeObserver(() => {
    if (shown?.still) return;
    void app.sendSizeChanged({ height: Math.ceil(root.getBoundingClientRect().height) }).catch(() => {});
  }).observe(root);
  setInterval(() => void refresh(), LOG_MAP_REFRESH_MS);
}
