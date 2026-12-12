import { useEffect, useRef, useState } from "react";
import { APP_SANDBOX, createBridge, documentTheme, withAppCsp } from "./appBridge.ts";
import type { AppApi, AppDirective, Bridge } from "./appBridge.ts";
import { liveCardKey, MOVED_TITLE, SHOW_HERE, windowLiveCards } from "./liveCards.ts";
import { mapOf, LogMapView } from "./logMapView.tsx";
import type { LiveCard, LiveCards } from "./liveCards.ts";

export const APP_STYLE_ID = "logAppStyle";
export const APP_CSS = `
.logapp{margin:8px 0;max-width:1100px;border-radius:14px;overflow:hidden}
.logapp iframe{display:block;width:100%;border:0;background:transparent;color-scheme:normal}
.logapp .la-note{padding:14px 16px;border:1px solid var(--ui-stroke-tertiary,#e2e8f0);border-radius:14px;font-size:13px;color:var(--ui-text-tertiary,#64748b)}
.logapp .la-moved{display:flex;align-items:center;justify-content:space-between;gap:12px}
.logapp .la-moved button{font:inherit;font-size:12px;padding:5px 10px;border-radius:8px;border:1px solid var(--ui-stroke-tertiary,#e2e8f0);background:transparent;color:var(--ui-text-primary,#0f172a);cursor:pointer}
.logMapView{margin:8px 0;max-width:1100px;border:1px solid var(--ui-stroke-tertiary,#e2e8f0);border-radius:14px;padding:14px 16px;font-size:13px;line-height:1.45;color:var(--ui-text-primary,#0f172a);max-height:720px;overflow:auto}
.logMapView .lm-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px}
.logMapView .lm-head span{color:var(--ui-text-tertiary,#64748b);font-size:12px}
.logMapView .lm-topic{margin:12px 0}
.logMapView .lm-topic h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--ui-text-tertiary,#64748b)}
.logMapView .lm-topic h4 span{opacity:.7}
.logMapView .lm-item{border-top:1px solid var(--ui-stroke-tertiary,#e2e8f0);padding:7px 0}
.logMapView .lm-title{display:flex;justify-content:space-between;gap:10px;font-weight:600}
.logMapView .lm-title em{font-style:normal;font-weight:400;color:var(--ui-text-tertiary,#64748b);font-size:11px;white-space:nowrap}
.logMapView .lm-item p{margin:2px 0 0;color:var(--ui-text-secondary,#334155)}
.logMapView .lm-empty{color:var(--ui-text-tertiary,#64748b)}
`;

type State = { kind: "loading" } | { kind: "drawn"; html: string; uri: string } | { kind: "failed"; text: string };

export function injectAppStyles(doc: Document = document): void {
  let el = doc.getElementById(APP_STYLE_ID);
  if (!el) {
    el = doc.createElement("style");
    el.id = APP_STYLE_ID;
    doc.head.appendChild(el);
  }
  el.textContent = APP_CSS;
}

function Note({ text }: { text: string }) {
  return (
    <div className="logapp">
      <div className="la-note">{text}</div>
    </div>
  );
}

function Moved({ onShow }: { onShow: () => void }) {
  return (
    <div className="la-note la-moved" data-live-card="moved">
      <span>{MOVED_TITLE}</span>
      <button type="button" onClick={onShow}>
        {SHOW_HERE}
      </button>
    </div>
  );
}

export function LogApp({ directive, problem, streaming, api, send, open, loadView, cards = windowLiveCards() }: { directive: AppDirective | null; problem?: string; streaming: boolean; api: AppApi; send: (text: string) => boolean; open: (url: string) => boolean; loadView?: (id: string) => Promise<unknown>; cards?: LiveCards }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const card = useRef<LiveCard | null>(null);
  const bridge = useRef<Bridge | null>(null);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [height, setHeight] = useState(420);
  const [width, setWidth] = useState<number | null>(null);
  const [live, setLive] = useState(true);
  const key = directive ? `${directive.tool}|${directive.view ?? ""}|${JSON.stringify(directive.args)}` : "";
  const liveKey = streaming || problem ? null : liveCardKey(directive);

  useEffect(() => {
    if (!liveKey || !anchor.current) return;
    const made: LiveCard = { key: liveKey, anchor, setLive };
    card.current = made;
    const leave = cards.join(made);
    return () => {
      leave();
      card.current = null;
      setLive(true);
    };
  }, [liveKey, cards]);

  useEffect(() => {
    if (streaming || !directive) return;
    let live = true;
    setState({ kind: "loading" });
    api
      .resource(directive.tool)
      .then((resource) => {
        if (live) setState({ kind: "drawn", html: withAppCsp(resource.html, resource.csp), uri: resource.uri });
      })
      .catch((error: unknown) => {
        if (live) setState({ kind: "failed", text: error instanceof Error ? error.message : String(error) });
      });
    return () => {
      live = false;
    };
  }, [key, streaming]);

  const html = state.kind === "drawn" ? state.html : "";
  useEffect(() => {
    if (!html || !directive || !live) return;
    const post = (message: Record<string, unknown>) => frame.current?.contentWindow?.postMessage(message, "*");
    const made = createBridge(directive, api, { post, setHeight, setWidth, send, open, theme: () => documentTheme() });
    bridge.current = made;
    const onMessage = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      void made.handle(event.data);
    };
    window.addEventListener("message", onMessage);
    const syncTheme = () => {
      if (directive.tool === "showCards" && frame.current) frame.current.style.colorScheme = documentTheme().theme;
      made.themeChanged();
    };
    syncTheme();
    const watcher = new MutationObserver(syncTheme);
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    return () => {
      window.removeEventListener("message", onMessage);
      watcher.disconnect();
      bridge.current = null;
    };
  }, [html, key, live]);

  const mapped = directive?.tool === "logMap" && directive.view && loadView ? directive.view : null;
  const [stored, setStored] = useState<{ kind: "loading" } | { kind: "ready"; body: unknown } | { kind: "failed" }>({ kind: "loading" });
  useEffect(() => {
    if (!mapped || !loadView || streaming) return;
    let live = true;
    setStored({ kind: "loading" });
    loadView(mapped)
      .then((body) => {
        if (live) setStored({ kind: "ready", body });
      })
      .catch(() => {
        if (live) setStored({ kind: "failed" });
      });
    return () => {
      live = false;
    };
  }, [mapped, streaming]);

  if (problem) return <Note text={problem} />;
  if (mapped) {
    if (streaming || stored.kind === "loading") return <div className="logapp"><div className="la-note">Opening the log map...</div></div>;
    const map = stored.kind === "ready" ? mapOf(stored.body) : null;
    if (!map) return <div className="logapp"><div className="la-note">The log map isn't in this view.</div></div>;
    return <LogMapView map={map} find={typeof directive?.args.find === "string" ? directive.args.find : ""} />;
  }
  if (streaming || !directive || state.kind === "loading") return <div ref={anchor} className="logapp"><div className="la-note">Opening the view...</div></div>;
  if (state.kind === "failed") return <div ref={anchor} className="logapp"><div className="la-note">{`This view can't be opened here: ${state.text}`}</div></div>;
  return (
    <div ref={anchor} className="logapp" data-app-tool={directive.tool} data-app-uri={state.uri} data-live-card={live ? "live" : "moved"}>
      {live ? <iframe ref={frame} sandbox={APP_SANDBOX} srcDoc={html} style={{ height, ...(directive.tool === "showCards" ? { colorScheme: documentTheme().theme } : {}), ...(width ? { width, maxWidth: "100%" } : {}) }} title={state.uri} /> : <Moved onShow={() => card.current && cards.pick(card.current)} />}
    </div>
  );
}
